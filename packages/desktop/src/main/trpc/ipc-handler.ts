import { ipcMain, type IpcMainInvokeEvent } from 'electron'
import { TRPCError } from '@trpc/server'
import superjson from 'superjson'
import { appRouter } from './router'

// IPC 채널명 상수
export const TRPC_IPC_CHANNEL = 'trpc:ipc'

/**
 * IPC 요청 타입 정의
 */
interface IPCRequest {
  id: number | string
  type: 'query' | 'mutation' | 'subscription'
  path: string
  input?: unknown
}

/**
 * IPC 응답 타입 정의
 */
interface IPCResponse {
  id: number | string
  result?: {
    type: 'data'
    data: unknown
  }
  error?: {
    code: string
    message: string
    data?: unknown
  }
}

/**
 * tRPC 에러 코드를 HTTP 상태 코드로 변환
 */
function getHTTPStatusCode(code: string): number {
  const statusMap: Record<string, number> = {
    PARSE_ERROR: 400,
    BAD_REQUEST: 400,
    UNAUTHORIZED: 401,
    FORBIDDEN: 403,
    NOT_FOUND: 404,
    METHOD_NOT_SUPPORTED: 405,
    TIMEOUT: 408,
    CONFLICT: 409,
    PRECONDITION_FAILED: 412,
    PAYLOAD_TOO_LARGE: 413,
    UNSUPPORTED_MEDIA_TYPE: 415,
    UNPROCESSABLE_CONTENT: 422,
    TOO_MANY_REQUESTS: 429,
    CLIENT_CLOSED_REQUEST: 499,
    INTERNAL_SERVER_ERROR: 500,
    NOT_IMPLEMENTED: 501
  }
  return statusMap[code] ?? 500
}

/**
 * 경로를 따라 라우터에서 프로시저를 찾아 실행
 */
async function executeProcedure(
  path: string,
  type: 'query' | 'mutation' | 'subscription',
  input: unknown
): Promise<unknown> {
  const pathParts = path.split('.')

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  let current: any = appRouter

  // 경로를 따라 탐색
  for (let i = 0; i < pathParts.length; i++) {
    const part = pathParts[i]

    if (current._def?.procedures?.[part]) {
      // 직접 프로시저인 경우
      current = current._def.procedures[part]
    } else if (current[part]) {
      // 중첩 라우터인 경우
      current = current[part]
    } else if (current._def?.router && current[part]) {
      current = current[part]
    } else {
      throw new TRPCError({
        code: 'NOT_FOUND',
        message: `Procedure not found: ${path}`
      })
    }
  }

  // 프로시저 실행
  if (current?._def?.type === type || current?._def?.$type === type) {
    // tRPC 프로시저 구조에서 실행
    const resolver = current._def.resolver
    if (resolver) {
      return await resolver({ ctx: {}, input, path, type })
    }
  }

  // createCaller 방식으로 실행
  const caller = appRouter.createCaller({})
  const parts = path.split('.')

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  let method: any = caller
  for (const part of parts) {
    method = method[part]
  }

  if (typeof method === 'function') {
    return await method(input)
  }

  // query/mutation 객체인 경우
  if (method && typeof method[type] === 'function') {
    return await method[type](input)
  }

  throw new TRPCError({
    code: 'NOT_FOUND',
    message: `Procedure not found: ${path}`
  })
}

/**
 * tRPC IPC 핸들러 설정
 * Main Process에서 Renderer로부터 오는 tRPC 요청을 처리합니다.
 */
export function setupTRPCHandler(): void {
  ipcMain.handle(
    TRPC_IPC_CHANNEL,
    async (_event: IpcMainInvokeEvent, request: IPCRequest): Promise<IPCResponse> => {
      const { id, type, path, input } = request

      // 입력값 역직렬화 (superjson 사용)
      const deserializedInput =
        input !== undefined
          ? superjson.deserialize(input as Parameters<typeof superjson.deserialize>[0])
          : undefined

      try {
        const result = await executeProcedure(path, type, deserializedInput)

        // 성공 응답 반환 (superjson으로 직렬화)
        return {
          id,
          result: {
            type: 'data',
            data: superjson.serialize(result)
          }
        }
      } catch (error) {
        // 에러 처리 및 tRPC 에러 형식으로 반환
        const trpcError =
          error instanceof TRPCError
            ? error
            : new TRPCError({
                code: 'INTERNAL_SERVER_ERROR',
                message: error instanceof Error ? error.message : 'Unknown error'
              })

        return {
          id,
          error: {
            code: trpcError.code,
            message: trpcError.message,
            data: {
              code: trpcError.code,
              httpStatus: getHTTPStatusCode(trpcError.code),
              path
            }
          }
        }
      }
    }
  )
}
