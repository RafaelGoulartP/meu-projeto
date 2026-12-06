document.querySelectorAll('[data-remover-video]').forEach((formulario) => {
  formulario.addEventListener('submit', (evento) => {
    const nome = formulario.dataset.nomeVideo
    if (!window.confirm(`Remover o vídeo “${nome}”? Esta ação não pode ser desfeita.`)) {
      evento.preventDefault()
    }
  })
})
