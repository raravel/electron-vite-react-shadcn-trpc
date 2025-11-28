import { createTRPCClient } from '@trpc/client'
import { ipcLink } from './ipc-link'
import type { AppRouter } from '../../../main/trpc/router'

/**
 * tRPC 클라이언트 인스턴스
 * Renderer에서 Main Process의 API를 호출할 때 사용합니다.
 */
export const trpc = createTRPCClient<AppRouter>({
  links: [ipcLink<AppRouter>()]
})
