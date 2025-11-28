import { useEffect, useState } from 'react'
import { trpc } from './trpc/client'
import { Button } from './components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from './components/ui/card'
import { Input } from './components/ui/input'

interface SystemInfo {
  platform: string
  arch: string
  nodeVersion: string
  electronVersion: string
  appVersion: string
  appName: string
}

interface GreetingResponse {
  message: string
  timestamp: Date
}

function App(): JSX.Element {
  const [systemInfo, setSystemInfo] = useState<SystemInfo | null>(null)
  const [greeting, setGreeting] = useState<GreetingResponse | null>(null)
  const [name, setName] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  // 시스템 정보 조회
  useEffect(() => {
    trpc.system.getInfo
      .query()
      .then(setSystemInfo)
      .catch((err) => setError(err.message))
  }, [])

  // 인사 요청
  const handleGreet = async () => {
    if (!name.trim()) return

    setLoading(true)
    setError(null)

    try {
      const result = await trpc.greeting.hello.query({ name })
      setGreeting(result)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unknown error')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="min-h-screen bg-background p-8">
      <div className="mx-auto max-w-2xl space-y-6">
        <h1 className="text-3xl font-bold">SOPIA Desktop</h1>
        <p className="text-muted-foreground">Electron + tRPC (수동 IPC 브릿지) + shadcn/ui</p>

        {error && <div className="rounded-md bg-destructive/10 p-4 text-destructive">{error}</div>}

        {/* 시스템 정보 카드 */}
        <Card>
          <CardHeader>
            <CardTitle>시스템 정보</CardTitle>
            <CardDescription>tRPC를 통해 Main Process에서 가져온 정보</CardDescription>
          </CardHeader>
          <CardContent>
            {systemInfo ? (
              <dl className="grid grid-cols-2 gap-2 text-sm">
                <dt className="font-medium">플랫폼</dt>
                <dd>{systemInfo.platform}</dd>
                <dt className="font-medium">아키텍처</dt>
                <dd>{systemInfo.arch}</dd>
                <dt className="font-medium">Node.js</dt>
                <dd>{systemInfo.nodeVersion}</dd>
                <dt className="font-medium">Electron</dt>
                <dd>{systemInfo.electronVersion}</dd>
                <dt className="font-medium">앱 이름</dt>
                <dd>{systemInfo.appName}</dd>
                <dt className="font-medium">앱 버전</dt>
                <dd>{systemInfo.appVersion}</dd>
              </dl>
            ) : (
              <p className="text-muted-foreground">로딩 중...</p>
            )}
          </CardContent>
        </Card>

        {/* 인사 테스트 카드 */}
        <Card>
          <CardHeader>
            <CardTitle>tRPC 테스트</CardTitle>
            <CardDescription>입력값 검증 및 응답 테스트</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex gap-2">
              <Input
                placeholder="이름을 입력하세요"
                value={name}
                onChange={(e) => setName(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && handleGreet()}
              />
              <Button onClick={handleGreet} disabled={loading || !name.trim()}>
                {loading ? '로딩...' : '인사하기'}
              </Button>
            </div>

            {greeting && (
              <div className="rounded-md bg-muted p-4">
                <p className="font-medium">{greeting.message}</p>
                <p className="text-xs text-muted-foreground">
                  {new Date(greeting.timestamp).toLocaleString('ko-KR')}
                </p>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  )
}

export default App
