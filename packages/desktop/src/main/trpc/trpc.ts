import { initTRPC } from '@trpc/server'
import superjson from 'superjson'

/**
 * tRPC 인스턴스 초기화
 * superjson을 transformer로 사용하여 Date, Map, Set 등 직렬화
 */
const t = initTRPC.create({
  transformer: superjson
})

export const router = t.router
export const publicProcedure = t.procedure
