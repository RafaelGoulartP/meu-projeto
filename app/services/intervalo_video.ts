export type IntervaloVideo = { inicio: number; fim: number } | 'ignorar' | 'insatisfazivel'

// Limite de cada resposta parcial do player: 1 MiB (1.048.576 bytes).
export const TAMANHO_MAXIMO_TRECHO_VIDEO = 1024 * 1024

export function interpretarIntervalo(cabecalho: string | undefined, tamanho: number): IntervaloVideo {
  if (!cabecalho) return 'ignorar'
  const partes = /^bytes=(\d*)-(\d*)$/i.exec(cabecalho.trim())
  if (!partes || (!partes[1] && !partes[2])) return 'ignorar'
  const total = BigInt(tamanho)

  if (!partes[1]) {
    const sufixo = BigInt(partes[2])
    if (sufixo === 0n || total === 0n) return 'insatisfazivel'
    return { inicio: Number(sufixo >= total ? 0n : total - sufixo), fim: tamanho - 1 }
  }

  const inicio = BigInt(partes[1])
  const fim = partes[2] ? BigInt(partes[2]) : total - 1n
  if (partes[2] && fim < inicio) return 'ignorar'
  if (inicio >= total) return 'insatisfazivel'
  return { inicio: Number(inicio), fim: Number(fim >= total ? total - 1n : fim) }
}
