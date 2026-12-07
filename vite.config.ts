import { defineConfig } from 'vite'
import adonisjs from '@adonisjs/vite/client'
import tailwindcss from '@tailwindcss/vite'

export default defineConfig({
  plugins: [
    tailwindcss(),
    adonisjs({
      /**
       * Entrypoints of your application. Each entrypoint will
       * result in a separate bundle.
       */
      entryPoints: ['resources/css/app.css', 'resources/js/app.js', 'resources/js/foto_perfil.js', 'resources/js/remover_video.js', 'resources/js/menu_lateral.js', 'resources/css/login.css', 'resources/css/signup.css', 'resources/css/tailwind.css'],

      /**
       * Paths to watch and reload the browser on file change
       */
      reload: ['resources/views/**/*.edge'],
    }),
  ],

  server: {
    fs: {
      deny: [
        '.env', '.env.*', '*.{crt,pem,key,p12,pfx,cer,der}', '.npmrc', '.yarnrc.yml', '**/.git/**',
        '**/storage/**',
      ],
    },
    watch: {
      ignored: ['**/storage/**', '**/tmp/**'],
    },
  },
})
