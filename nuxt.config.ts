import tailwindcss from '@tailwindcss/vite'

// https://nuxt.com/docs/api/configuration/nuxt-config
export default defineNuxtConfig({
  compatibilityDate: '2025-07-15',
  telemetry: false,
  devtools: { enabled: true },
  imports: {
    dirs: ['api'],
  },
  modules: ['@element-plus/nuxt'],
  elementPlus: {
    defaultLocale: 'zh-cn',
  },
  css: ['~/assets/tailwind.css', '~/assets/admin.scss'],
  vite: {
    plugins: [tailwindcss()],
  },
  nitro: {
    externals: {
      external: ['mysql2', '@aws-sdk/client-s3', 'redis'],
    },
    serverAssets: [
      {
        baseName: 'sql',
        dir: './server/sql',
      },
    ],
  },
  runtimeConfig: {
    mysql: {
      host: '127.0.0.1',
      port: 3306,
      user: 'root',
      password: 'root123',
      database: 'nuxt_app',
    },
    storage: {
      driver: 'local',
    },
    s3: {
      endpoint: '',
      region: 'us-east-1',
      bucket: '',
      accessKey: '',
      secretKey: '',
    },
    redis: {
      mode: 'single',
      url: '',
      nodes: '',
      password: '',
    },
  },
})
