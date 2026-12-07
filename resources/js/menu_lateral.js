const menu = document.querySelector('[data-menu-lateral]')
const botao = document.querySelector('[data-alternar-menu]')
const conteudo = menu?.querySelector('[data-conteudo-menu]')
const chavePreferencia = 'meu-curso:menu-recolhido'

if (menu && botao && conteudo) {
  // Atualiza o menu e a descrição do botão conforme o estado atual.
  const atualizarMenu = (recolhido) => {
    // Mantém o botão dentro da lateral visível; esconde somente os links e a marca.
    conteudo.hidden = recolhido
    menu.dataset.recolhido = String(recolhido)
    const descricao = recolhido ? 'Abrir menu' : 'Recolher menu'
    botao.setAttribute('aria-expanded', String(!recolhido))
    botao.setAttribute('aria-label', descricao)
    botao.title = descricao
    botao.querySelector('[data-texto-menu]').textContent = descricao
  }

  // Recupera a preferência para manter o estado ao navegar entre páginas.
  try {
    atualizarMenu(localStorage.getItem(chavePreferencia) === 'true')
  } catch {
    atualizarMenu(false)
  }

  botao.addEventListener('click', () => {
    const recolhido = !conteudo.hidden
    atualizarMenu(recolhido)
    try {
      localStorage.setItem(chavePreferencia, String(recolhido))
    } catch {
      // O botão continua funcionando mesmo se o navegador bloquear o armazenamento.
    }
  })
}
