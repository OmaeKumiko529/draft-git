/**
 * ID 生成器 —— 使用 Web Crypto API 计算 SHA-256 哈希
 *
 * Token.id = SHA-256(text) 前 8 位
 * Block.id = SHA-256(content|alt) 前 16 位
 */

async function sha256Hex(input: string): Promise<string> {
  const encoder = new TextEncoder()
  const data = encoder.encode(input)
  const hashBuffer = await crypto.subtle.digest('SHA-256', data)
  const hashArray = Array.from(new Uint8Array(hashBuffer))
  return hashArray.map((b) => b.toString(16).padStart(2, '0')).join('')
}

/** 生成 Token ID（SHA-256 前 8 位） */
export async function generateTokenId(text: string): Promise<string> {
  const hash = await sha256Hex(text)
  return hash.slice(0, 8)
}

/** 生成 Block ID（SHA-256 前 16 位） */
export async function generateBlockId(text: string): Promise<string> {
  const hash = await sha256Hex(text)
  return hash.slice(0, 16)
}
