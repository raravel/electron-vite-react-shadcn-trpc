import { TRPCClientError, type TRPCLink } from '@trpc/client'
import { type AnyRouter } from '@trpc/server'
import { observable } from '@trpc/server/observable'
import superjson from 'superjson'

/**
 * 요청 ID 생성을 위한 카운터
 */
let requestId = 0

/**
 * IPC 응답 타입 정의
 */
interface IPCResponse {
  id: number | string
  result?: {
    type: 'data'
    data: { json: unknown; meta?: unknown }
  }
  error?: {
    code: string
    message: string
    data?: unknown
  }
}

/**
 * Electron IPC를 통한 tRPC 커스텀 링크
 * HTTP 대신 IPC를 사용하여 Main Process와 통신합니다.
 */
export function ipcLink<TRouter extends AnyRouter>(): TRPCLink<TRouter> {
  return () => {
    return ({ op }) => {
      return observable((observer) => {
        const { type, path, input } = op

        // 요청 ID 생성
        const id = ++requestId

        // 입력값 직렬화
        const serializedInput = input !== undefined ? superjson.serialize(input) : undefined

        // IPC 요청 전송
        window.electronAPI.trpc
          .invoke({
            id,
            type,
            path,
            input: serializedInput
          })
          .then((response) => {
            const res = response as IPCResponse

            if (res.error) {
              // 에러 응답 처리
              observer.error(
                TRPCClientError.from({
                  error: res.error,
                  isDone: true,
                  result: null
                })
              )
              return
            }

            if (res.result) {
              // 성공 응답 역직렬화
              const data = superjson.deserialize(
                res.result.data as Parameters<typeof superjson.deserialize>[0]
              )

              observer.next({
                result: {
                  type: 'data',
                  data
                }
              })
              observer.complete()
            }
          })
          .catch((error) => {
            observer.error(
              TRPCClientError.from({
                error: {
                  code: 'INTERNAL_SERVER_ERROR',
                  message: error instanceof Error ? error.message : 'Unknown error'
                },
                isDone: true,
                result: null
              })
            )
          })

        // cleanup 함수 (subscription 취소 시 호출)
        return () => {
          // IPC는 취소 불가능하므로 빈 함수
        }
      })
    }
  }
}
