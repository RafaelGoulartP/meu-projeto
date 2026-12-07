import { BaseSeeder } from '@adonisjs/lucid/seeders'
import { access } from 'node:fs/promises'
import app from '@adonisjs/core/services/app'
import Course from '#models/course'
import User from '#models/user'
import { salvarVideoExemplo } from '#database/helpers/video_exemplo'
import { videoExemplo } from '#services/arquivos_video'

// Catálogo demonstrativo do Professor João; reexecutar atualiza os mesmos cursos e aulas.
const catalogo = [
  {
    name: 'HTML e CSS do zero',
    caminhoCapa: '/imagens/cursos/catalogo-html-css.svg',
    descricao: 'Estruture páginas acessíveis e crie seu primeiro site com HTML semântico e CSS.',
    aulas: [
      'Estrutura de uma página HTML',
      'Textos, links e imagens',
      'Formulários acessíveis',
      'Seletores, cores e tipografia',
      'Projeto: página de apresentação',
    ],
  },
  {
    name: 'Layouts responsivos com CSS',
    caminhoCapa: '/imagens/cursos/catalogo-responsivo.svg',
    descricao: 'Crie interfaces para celular e desktop usando Flexbox, Grid e media queries.',
    aulas: [
      'Planejando um layout responsivo',
      'Alinhamento com Flexbox',
      'Organização com CSS Grid',
      'Breakpoints e media queries',
      'Projeto: catálogo responsivo',
    ],
  },
  {
    name: 'JavaScript na prática',
    caminhoCapa: '/imagens/cursos/catalogo-javascript.svg',
    descricao:
      'Aprenda os fundamentos da linguagem e dê vida às suas páginas com exercícios progressivos.',
    aulas: [
      'Variáveis e tipos de dados',
      'Condições e operadores',
      'Laços e arrays',
      'Funções e objetos',
      'Projeto: calculadora interativa',
    ],
  },
  {
    name: 'DOM e eventos no navegador',
    caminhoCapa: '/imagens/cursos/catalogo-dom.svg',
    descricao:
      'Transforme páginas estáticas em interfaces interativas com eventos, formulários e armazenamento local.',
    aulas: [
      'Selecionando elementos do DOM',
      'Cliques e eventos de teclado',
      'Validação de formulários',
      'Persistência com localStorage',
      'Projeto: lista de tarefas',
    ],
  },
  {
    name: 'TypeScript para aplicações web',
    caminhoCapa: '/imagens/cursos/catalogo-typescript.svg',
    descricao:
      'Use tipos, interfaces e generics para organizar aplicações JavaScript com mais segurança.',
    aulas: [
      'Primeiros passos com tipos',
      'Interfaces e tipos personalizados',
      'Uniões e refinamento de tipos',
      'Funções genéricas',
      'Projeto: catálogo com tipagem',
    ],
  },
  {
    name: 'Introdução ao AdonisJS',
    caminhoCapa: '/imagens/cursos/catalogo-adonisjs.svg',
    descricao:
      'Construa uma aplicação com rotas, controllers, templates Edge e os recursos do AdonisJS.',
    aulas: [
      'Organização do projeto',
      'Rotas e parâmetros',
      'Controllers e respostas',
      'Templates e layouts com Edge',
      'Projeto: cadastro de cursos',
    ],
  },
  {
    name: 'Banco de dados com SQL e Lucid',
    caminhoCapa: '/imagens/cursos/catalogo-banco-dados.svg',
    descricao:
      'Modele dados relacionais e trabalhe com consultas, migrations e relacionamentos usando Lucid.',
    aulas: [
      'Tabelas, chaves e relacionamentos',
      'Consultas e filtros com SQL',
      'Migrations e models',
      'Relacionamentos e carregamento de dados',
      'Projeto: catálogo persistente',
    ],
  },
  {
    name: 'Git e GitHub no dia a dia',
    caminhoCapa: '/imagens/cursos/catalogo-git.svg',
    descricao:
      'Organize o histórico do seu código e pratique um fluxo de colaboração com branches e revisões.',
    aulas: [
      'Primeiro repositório e commits',
      'Entendendo o histórico',
      'Branches e merges',
      'Resolvendo conflitos',
      'Pull requests e revisão de código',
    ],
  },
  {
    name: 'APIs REST com Node.js',
    caminhoCapa: '/imagens/cursos/catalogo-apis.svg',
    descricao:
      'Planeje endpoints e pratique requisições, validação e tratamento de erros em uma API web.',
    aulas: [
      'HTTP e recursos REST',
      'Rotas e respostas JSON',
      'Validação de entradas',
      'Paginação e filtros',
      'Projeto: API de tarefas',
    ],
  },
  {
    name: 'Design de interfaces com Figma',
    caminhoCapa: '/imagens/cursos/catalogo-interfaces.svg',
    descricao:
      'Planeje interfaces claras com hierarquia visual, componentes e protótipos navegáveis.',
    aulas: [
      'Hierarquia visual e espaçamento',
      'Cores e tipografia',
      'Componentes e estados',
      'Layouts e protótipos',
      'Projeto: interface de estudos',
    ],
  },
  {
    name: 'Acessibilidade na web',
    caminhoCapa: '/imagens/cursos/catalogo-acessibilidade.svg',
    descricao:
      'Crie páginas mais inclusivas com HTML semântico, navegação por teclado e formulários acessíveis.',
    aulas: [
      'Fundamentos de acessibilidade',
      'Estrutura semântica e títulos',
      'Foco e navegação por teclado',
      'Rótulos e mensagens de erro',
      'Revisão de uma página acessível',
    ],
  },
  {
    name: 'Testes de aplicações web',
    caminhoCapa: '/imagens/cursos/catalogo-testes.svg',
    descricao:
      'Pratique a verificação dos fluxos essenciais de uma aplicação, do planejamento à automação.',
    aulas: [
      'Planejando os cenários de teste',
      'Testes unitários de funções',
      'Testando rotas e respostas',
      'Testando formulários no navegador',
      'Projeto: validação de um fluxo completo',
    ],
  },
]

export default class CatalogoJoaoSeeder extends BaseSeeder {
  static environment = ['development', 'test']

  async run() {
    await Promise.all([
      access(videoExemplo()),
      ...catalogo.map((curso) => access(app.publicPath(curso.caminhoCapa.slice(1)))),
    ])

    // Cria a conta de demonstração somente se ela ainda não existir.
    // Ao reexecutar, preserva o nome, a senha e as permissões da conta existente.
    const usuario = await User.firstOrCreate(
      { email: 'prof@gmail.com' },
      { fullName: 'Professor João', password: 'Aprender123!', isAdmin: false }
    )

    for (const dados of catalogo) {
      const curso = await Course.updateOrCreate(
        { name: dados.name, userId: usuario.id },
        { descricao: dados.descricao, caminhoCapa: dados.caminhoCapa }
      )

      for (const [indice, nome] of dados.aulas.entries()) {
        await salvarVideoExemplo(
          { courseId: curso.id, name: `Aula ${indice + 1}: ${nome}` },
          {
            userId: usuario.id,
            descricao: `${nome}. Aula ${indice + 1} de ${dados.aulas.length} do curso ${dados.name}. Vídeo demonstrativo para explorar a plataforma, sem conteúdo didático sobre o tema.`,
          }
        )
      }
    }
  }
}
