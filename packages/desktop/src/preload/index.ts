import { contextBridge, ipcRenderer } from 'electron'

// IPC 채널명 (Main과 동일해야 함)
const TRPC_IPC_CHANNEL = 'trpc:ipc'

/**
 * tRPC IPC 요청 타입
 */
interface IPCRequest {
  id: number | string
  type: 'query' | 'mutation' | 'subscription'
  path: string
  input?: unknown
}

/**
 * Renderer에서 사용할 API 정의
 */
const electronAPI = {
  /**
   * tRPC 요청을 Main Process로 전달
   */
  trpc: {
    invoke: (request: IPCRequest): Promise<unknown> => {
      return ipcRenderer.invoke(TRPC_IPC_CHANNEL, request)
    }
  }
}

// contextBridge를 통해 안전하게 API 노출
contextBridge.exposeInMainWorld('electronAPI', electronAPI)

// 타입 선언을 위한 export
export type ElectronAPI = typeof electronAPI
