import { z } from 'zod'
import { router, publicProcedure } from './trpc'
import { app } from 'electron'

/**
 * 메인 tRPC 라우터 정의
 * 여기에 모든 프로시저(API 엔드포인트)를 추가합니다.
 */
export const appRouter = router({
  // 시스템 정보 조회
  system: router({
    getInfo: publicProcedure.query(() => {
      return {
        platform: process.platform,
        arch: process.arch,
        nodeVersion: process.version,
        electronVersion: process.versions.electron,
        appVersion: app.getVersion(),
        appName: app.getName()
      }
    }),

    getPaths: publicProcedure.query(() => {
      return {
        userData: app.getPath('userData'),
        temp: app.getPath('temp'),
        documents: app.getPath('documents')
      }
    })
  }),

  // 인사말 (입력 검증 포함)
  greeting: router({
    hello: publicProcedure
      .input(z.object({ name: z.string().min(1) }))
      .query(({ input }) => {
        return {
          message: `Hello, ${input.name}!`,
          timestamp: new Date()
        }
      }),

    // Mutation 예시
    savePreference: publicProcedure
      .input(
        z.object({
          key: z.string(),
          value: z.unknown()
        })
      )
      .mutation(async ({ input }) => {
        // 실제로는 electron-store 등을 사용하여 저장
        console.log(`Saving preference: ${input.key} =`, input.value)
        return { success: true, key: input.key }
      })
  })
})

// 타입 내보내기 (Renderer에서 사용)
export type AppRouter = typeof appRouter
