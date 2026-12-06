import '@adonisjs/core/types/http'

type ParamValue = string | number | bigint | boolean

export type ScannedRoutes = {
  ALL: {
    'home': { paramsTuple?: []; params?: {} }
    'new_account.create': { paramsTuple?: []; params?: {} }
    'new_account.store': { paramsTuple?: []; params?: {} }
    'session.create': { paramsTuple?: []; params?: {} }
    'session.store': { paramsTuple?: []; params?: {} }
    'dashboard': { paramsTuple?: []; params?: {} }
    'perfil.index': { paramsTuple?: []; params?: {} }
    'perfil.editar': { paramsTuple?: []; params?: {} }
    'perfil.nome.salvar': { paramsTuple?: []; params?: {} }
    'perfil.foto.salvar': { paramsTuple?: []; params?: {} }
    'perfil.foto.remover': { paramsTuple?: []; params?: {} }
    'inscricoes.detalhar': { paramsTuple: [ParamValue]; params: {'cursoId': ParamValue} }
    'inscricoes.salvar': { paramsTuple: [ParamValue]; params: {'cursoId': ParamValue} }
    'session.destroy': { paramsTuple?: []; params?: {} }
    'meusCursos': { paramsTuple?: []; params?: {} }
    'cursos.criar': { paramsTuple?: []; params?: {} }
    'cursos.detalhar': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'videos.criar': { paramsTuple: [ParamValue]; params: {'cursoId': ParamValue} }
    'videos.salvar': { paramsTuple: [ParamValue]; params: {'cursoId': ParamValue} }
    'videos.stream': { paramsTuple: [ParamValue,ParamValue]; params: {'cursoId': ParamValue,'id': ParamValue} }
    'videos.detalhar': { paramsTuple: [ParamValue,ParamValue]; params: {'cursoId': ParamValue,'id': ParamValue} }
    'videos.curtir': { paramsTuple: [ParamValue,ParamValue]; params: {'cursoId': ParamValue,'id': ParamValue} }
    'cursos.salvar': { paramsTuple?: []; params?: {} }
    'admin.index': { paramsTuple?: []; params?: {} }
    'admin.users.index': { paramsTuple?: []; params?: {} }
    'admin.videos.index': { paramsTuple?: []; params?: {} }
    'videos.remover': { paramsTuple: [ParamValue,ParamValue]; params: {'cursoId': ParamValue,'id': ParamValue} }
  }
  GET: {
    'home': { paramsTuple?: []; params?: {} }
    'new_account.create': { paramsTuple?: []; params?: {} }
    'session.create': { paramsTuple?: []; params?: {} }
    'dashboard': { paramsTuple?: []; params?: {} }
    'perfil.index': { paramsTuple?: []; params?: {} }
    'perfil.editar': { paramsTuple?: []; params?: {} }
    'inscricoes.detalhar': { paramsTuple: [ParamValue]; params: {'cursoId': ParamValue} }
    'meusCursos': { paramsTuple?: []; params?: {} }
    'cursos.criar': { paramsTuple?: []; params?: {} }
    'cursos.detalhar': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'videos.criar': { paramsTuple: [ParamValue]; params: {'cursoId': ParamValue} }
    'videos.stream': { paramsTuple: [ParamValue,ParamValue]; params: {'cursoId': ParamValue,'id': ParamValue} }
    'videos.detalhar': { paramsTuple: [ParamValue,ParamValue]; params: {'cursoId': ParamValue,'id': ParamValue} }
    'admin.index': { paramsTuple?: []; params?: {} }
    'admin.users.index': { paramsTuple?: []; params?: {} }
    'admin.videos.index': { paramsTuple?: []; params?: {} }
  }
  HEAD: {
    'home': { paramsTuple?: []; params?: {} }
    'new_account.create': { paramsTuple?: []; params?: {} }
    'session.create': { paramsTuple?: []; params?: {} }
    'dashboard': { paramsTuple?: []; params?: {} }
    'perfil.index': { paramsTuple?: []; params?: {} }
    'perfil.editar': { paramsTuple?: []; params?: {} }
    'inscricoes.detalhar': { paramsTuple: [ParamValue]; params: {'cursoId': ParamValue} }
    'meusCursos': { paramsTuple?: []; params?: {} }
    'cursos.criar': { paramsTuple?: []; params?: {} }
    'cursos.detalhar': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'videos.criar': { paramsTuple: [ParamValue]; params: {'cursoId': ParamValue} }
    'videos.stream': { paramsTuple: [ParamValue,ParamValue]; params: {'cursoId': ParamValue,'id': ParamValue} }
    'videos.detalhar': { paramsTuple: [ParamValue,ParamValue]; params: {'cursoId': ParamValue,'id': ParamValue} }
    'admin.index': { paramsTuple?: []; params?: {} }
    'admin.users.index': { paramsTuple?: []; params?: {} }
    'admin.videos.index': { paramsTuple?: []; params?: {} }
  }
  POST: {
    'new_account.store': { paramsTuple?: []; params?: {} }
    'session.store': { paramsTuple?: []; params?: {} }
    'perfil.nome.salvar': { paramsTuple?: []; params?: {} }
    'perfil.foto.salvar': { paramsTuple?: []; params?: {} }
    'perfil.foto.remover': { paramsTuple?: []; params?: {} }
    'inscricoes.salvar': { paramsTuple: [ParamValue]; params: {'cursoId': ParamValue} }
    'session.destroy': { paramsTuple?: []; params?: {} }
    'videos.salvar': { paramsTuple: [ParamValue]; params: {'cursoId': ParamValue} }
    'videos.curtir': { paramsTuple: [ParamValue,ParamValue]; params: {'cursoId': ParamValue,'id': ParamValue} }
    'cursos.salvar': { paramsTuple?: []; params?: {} }
  }
  DELETE: {
    'videos.remover': { paramsTuple: [ParamValue,ParamValue]; params: {'cursoId': ParamValue,'id': ParamValue} }
  }
}
declare module '@adonisjs/core/types/http' {
  export interface RoutesList extends ScannedRoutes {}
}