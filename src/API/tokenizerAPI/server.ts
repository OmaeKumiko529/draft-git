import type { Plugin, ViteDevServer } from 'vite'
import nodejieba from 'nodejieba'
import type { LoadOptions } from './types'
import fs from 'fs'
import path from 'path'

const USERDICT = path.join(process.cwd(), 'userdict.utf8')
nodejieba.load({ userDict: USERDICT })

async function readBody(req: NodeJS.ReadableStream): Promise<string> {
  return new Promise((resolve, reject) => {
    let data = ''
    req.on('data', (chunk: Buffer) => { data += chunk.toString() })
    req.on('end', () => resolve(data))
    req.on('error', reject)
  })
}

function extractMethod(reqUrl: string | undefined): string {
  if (!reqUrl) return ''
  const pathname = reqUrl.split('?')[0] ?? ''
  return pathname.replace('/api/tokenizer/', '').replace(/^\//, '')
}

export function tokenizerServer(): Plugin {
  return {
    name: 'tokenizer-server',
    configureServer(server: ViteDevServer) {
      server.middlewares.use('/api/tokenizer', async (req, res, next) => {
        if (req.method !== 'POST') {
          res.writeHead(405, { 'Content-Type': 'application/json' })
          res.end(JSON.stringify({ success: false, error: 'POST only' }))
          return
        }
        const method = extractMethod(req.url)
        let body: string
        try { body = await readBody(req) } catch {
          res.writeHead(400, { 'Content-Type': 'application/json' })
          res.end(JSON.stringify({ success: false, error: 'Failed to read body' }))
          return
        }
        let params: Record<string, unknown>
        try { params = body ? JSON.parse(body) as Record<string, unknown> : {} } catch {
          res.writeHead(400, { 'Content-Type': 'application/json' })
          res.end(JSON.stringify({ success: false, error: 'Invalid JSON' }))
          return
        }
        try {
          let result: unknown
          switch (method) {
            case 'cut': if (params.strict !== undefined) { result = nodejieba.cut(params.sentence as string, params.strict as boolean) } else { result = nodejieba.cut(params.sentence as string) }; break
            case 'cutHMM': result = nodejieba.cutHMM(params.sentence as string); break
            case 'cutAll': result = nodejieba.cutAll(params.sentence as string); break
            case 'cutForSearch': if (params.strict !== undefined) { result = nodejieba.cutForSearch(params.sentence as string, params.strict as boolean) } else { result = nodejieba.cutForSearch(params.sentence as string) }; break
            case 'cutSmall': result = nodejieba.cutSmall(params.sentence as string, params.small as number); break
            case 'tag': result = nodejieba.tag(params.sentence as string); break
            case 'extract': result = nodejieba.extract(params.sentence as string, params.threshold as number); break
            case 'textRankExtract': result = nodejieba.textRankExtract(params.sentence as string, params.threshold as number); break
            case 'insertWord': if (params.tag !== undefined) { result = nodejieba.insertWord(params.word as string, params.tag as string) } else { result = nodejieba.insertWord(params.word as string) }; break
            case 'nounAdd':
              const w = params.word as string
              fs.appendFileSync(USERDICT, w + ' 3 n' + String.fromCharCode(10), 'utf8')
              nodejieba.insertWord(w, params.tag as string | undefined)
              result = true
              break
            case 'load': nodejieba.load(params.options as LoadOptions | undefined); result = true; break
            default:
              res.writeHead(404, { 'Content-Type': 'application/json' })
              res.end(JSON.stringify({ success: false, error: 'Unknown method: ' + method }))
              return
          }
          res.writeHead(200, { 'Content-Type': 'application/json' })
          res.end(JSON.stringify({ success: true, data: result }))
        } catch (err: unknown) {
          const message = err instanceof Error ? err.message : String(err)
          res.writeHead(500, { 'Content-Type': 'application/json' })
          res.end(JSON.stringify({ success: false, error: message }))
        }
      })
    }
  }
}
