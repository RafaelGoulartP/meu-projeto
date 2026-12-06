const formulario = document.querySelector('[data-foto-perfil]')

if (formulario) {
  const campo = formulario.querySelector('input[name="foto"]')
  const previa = formulario.querySelector('[data-foto-previa]')
  const avatarAtual = formulario.querySelector('[data-avatar-atual]')
  const erro = formulario.querySelector('[data-foto-erro]')
  let urlPrevia

  const limparPrevia = () => {
    if (urlPrevia) URL.revokeObjectURL(urlPrevia)
    urlPrevia = undefined
    previa.hidden = true
    previa.removeAttribute('src')
    avatarAtual.hidden = false
  }

  campo.addEventListener('change', () => {
    limparPrevia()
    campo.setCustomValidity('')
    erro.textContent = ''
    const arquivo = campo.files[0]
    if (!arquivo) return

    if (arquivo.size > 2 * 1024 * 1024) {
      erro.textContent = 'A foto deve ter no máximo 2 MB.'
    } else if (!['image/jpeg', 'image/png', 'image/webp'].includes(arquivo.type)) {
      erro.textContent = 'Escolha uma imagem JPG, PNG ou WebP.'
    }

    campo.setCustomValidity(erro.textContent)
    if (erro.textContent) return

    urlPrevia = URL.createObjectURL(arquivo)
    previa.src = urlPrevia
    previa.hidden = false
    avatarAtual.hidden = true
  })

  previa.addEventListener('error', () => {
    limparPrevia()
    erro.textContent = 'Não foi possível visualizar a imagem. Escolha outro arquivo.'
    campo.setCustomValidity(erro.textContent)
  })
  window.addEventListener('pagehide', limparPrevia)
}
