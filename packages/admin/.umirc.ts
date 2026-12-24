import { defineConfig } from '@umijs/max';
import { resolve } from 'path';
import { address } from '../shared/src/backendAddress';

// 生产同域路径部署：admin 挂 /admin 前缀（base 路由 + publicPath 静态资源 + favicon 都要带上）；
// 开发保持双端口无前缀
const isProd = process.env.NODE_ENV === 'production';
const prefix = isProd ? '/admin' : '';

export default defineConfig({
  base: `${prefix}/`,
  publicPath: `${prefix}/`,
  antd: {},
  model: {},
  initialState: {},
  access: {},
  request: {},
  favicons: [`${prefix}/ll.svg`],
  headScripts: ['https://at.alicdn.com/t/c/font_5240047_8oal9bcdk3o.js'],
  layout: {
    title: '华衿后台',
    locale: false,
    logo: '/manageLogo.svg',
  },
  routes: [
    {
      path: '/',
      layout: false,
      component: '@/pages/Login',
    },
    {
      path: '/dashboard',
      name: '工作台',
      component: '@/pages/Dashboard',
    },
    {
      path: '/account',
      name: '账号设置',
      component: '@/pages/Account',
    },
    {
      path: '/order',
      access: 'menuOrder',
      name: '订单管理',
      routes: [
        {
          path: '/order/list',
          component: '@/pages/order/list',
          name: '订单列表',
        },
        {
          // 发货管理：仅商家角色可见（后端 menus 下发 /order/ship 才显示，见 access.ts）
          path: '/order/ship',
          component: '@/pages/order/ship',
          name: '发货管理',
          access: 'menuOrderShip',
        },
      ],
    },
    {
      path: '/product',
      access: 'menuProduct',
      name: '商品管理',
      routes: [
        {
          path: '/product/list',
          access: 'menuProductList',
          component: '@/pages/product/list',
          name: '商品列表',
        },
        {
          path: '/product/sku',
          access: 'menuSku',
          component: '@/pages/product/sku',
          name: 'SKU 管理',
        },
      ],
    },
    {
      path: '/store',
      name: '店铺管理',
      // 仅平台管理员可见:后端不下发 /store 路径给商家即隐藏(见 access.ts)
      access: 'menuStore',
      routes: [
        {
          path: '/store/list',
          component: '@/pages/store/list',
          name: '店铺列表',
        },
      ],
    },
    {
      path: '/member',
      access: 'menuMember',
      name: '用户管理',
      routes: [
        {
          path: '/member/list',
          component: '@/pages/member/list',
          name: '用户列表',
        },
      ],
    },
    {
      path: '/system',
      name: '系统管理',
      access: 'menuSystem',
      routes: [
        {
          path: '/system/user',
          component: '@/pages/system/user',
          name: '用户管理',
        },
        {
          path: '/system/role',
          component: '@/pages/system/role',
          name: '角色管理',
        },
        {
          path: '/system/menu',
          component: '@/pages/system/menu',
          name: '菜单管理',
        },
        {
          path: '/system/dict',
          component: '@/pages/system/dict',
          name: '字典管理',
        },
      ],
    },
  ],
  npmClient: 'pnpm',
  utoopack: {},
  alias: {
    shared: resolve(__dirname, '../shared/src'),
  },
  proxy: {
    '/api': {
      target: address,
      changeOrigin: true,
    },
  },
});
