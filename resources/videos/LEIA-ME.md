# Vídeo demonstrativo

`demonstracao.mp4` é o exemplo `flower.mp4` disponibilizado pela MDN no diretório
de vídeos CC0:
https://interactive-examples.mdn.mozilla.net/media/cc0-videos/flower.mp4

Esse arquivo serve de origem para os exemplos. Os seeders criam uma cópia com
nome UUID para cada vídeo cadastrado; dois vídeos não podem apontar para o mesmo
arquivo. Reexecutar um seeder mantém as cópias já atribuídas.

O vídeo não contém as aulas descritas nos títulos dos exemplos.

Os arquivos cadastrados ficam em `storage/videos`, fora da pasta pública, e são
reproduzidos pela rota autenticada `/cursos/:cursoId/videos/:id/stream`.

Após atualizar uma instalação antiga, execute `node ace videos:migrar-arquivos`
antes de utilizar os vídeos. O comando verifica as cópias por SHA-256, atualiza o
banco e só então remove os arquivos públicos. Em caso de interrupção, execute o
mesmo comando novamente. O diário `storage/migracao-videos.json` permite retomar.
Execute uma instância do comando por vez, com os uploads e exclusões suspensos.

Em produção, mantenha `storage/videos` em armazenamento persistente, junto do
banco de dados. Ao usar a pasta `build` como aplicação, disponibilize os uploads
em `build/storage/videos`; eles não são incluídos automaticamente no build.
