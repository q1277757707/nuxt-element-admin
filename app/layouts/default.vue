<script setup lang="ts">
import type { Component } from 'vue'
import type { NavMenu } from '@@/shared/types/system'
import {
  ArrowDown,
  Avatar,
  Bell,
  Collection,
  Cpu,
  Document,
  Folder,
  Grid,
  HomeFilled,
  Key,
  Menu as MenuIcon,
  Monitor,
  OfficeBuilding,
  Postcard,
  Setting,
  SwitchButton,
  Timer,
  User,
} from '@element-plus/icons-vue'

const route = useRoute()
const { currentUser } = useCan()
const { data: menus } = await useApiFetch<NavMenu[]>('/api/auth/menus', { key: 'auth-menus' })

const menuIcons: Record<string, Component> = {
  '/system': Grid,
  '/monitor': Monitor,
  '/system/user': User,
  '/system/dept': OfficeBuilding,
  '/system/post': Postcard,
  '/system/menu': MenuIcon,
  '/system/role': Avatar,
  '/system/dict': Collection,
  '/system/config': Setting,
  '/monitor/oper-log': Document,
  '/monitor/login-log': Key,
  '/monitor/online': User,
  '/monitor/schedule': Timer,
  '/monitor/job': Document,
  '/system/file': Folder,
  '/system/notice': Bell,
  '/tool': Cpu,
  '/tool/gen': Cpu,
}

const { data: inbox, refresh: refreshInbox } = await useApiFetch<{ unread: number, rows: Array<{ noticeId: number, title: string, read: boolean }> }>('/api/system/notice/inbox', { key: 'notice-inbox' })

async function openNotice(noticeId: number) {
  await apiPost(`/api/system/notice/${noticeId}/read`)
  await refreshInbox()
  await navigateTo('/system/notice')
}

const crumbs = computed(() => {
  if (route.path === '/') return ['工作台']
  if (route.path === '/profile') return ['个人中心', '个人资料']
  for (const group of displayMenus.value) {
    const item = group.children?.find(child => child.path === route.path)
    if (item) return [group.menuName, item.menuName]
  }
  return ['系统管理']
})

const initial = computed(() => (currentUser.value?.nickname || currentUser.value?.username || '用').slice(0, 1))

const displayMenus = computed(() => {
  if (!currentUser.value) return []
  return (menus.value || []).filter(group => group.menuId !== 34 && group.path !== '/account')
})

const openedMenuGroups = computed(() => {
  const path = route.path
  for (const group of displayMenus.value) {
    if (group.children?.some(item => item.path === path)) return [`group-${group.menuId}`]
  }
  return []
})

onMounted(() => {
  if (currentUser.value && !menus.value?.length) void refreshNuxtData('auth-menus')
})

async function logout() {
  await apiPost('/api/auth/logout')
  currentUser.value = null
  await navigateTo('/login')
}

function onUserMenuCommand(command: string) {
  if (command === 'profile') void navigateTo('/profile')
  else if (command === 'logout') void logout()
}
</script>

<template>
  <el-container class="admin-shell">
    <el-aside class="admin-aside" width="220px">
      <div class="logo">
        <span class="logo-mark">管</span>
        <span>系统管理</span>
      </div>
      <el-menu
        :key="openedMenuGroups.join(',') || 'root'"
        class="aside-menu"
        :default-active="route.path"
        :default-openeds="openedMenuGroups"
        unique-opened
        router
        background-color="#0f172a"
        text-color="rgba(255,255,255,.72)"
        active-text-color="#fff"
      >
        <el-menu-item index="/">
          <el-icon><HomeFilled /></el-icon>
          <span>首页</span>
        </el-menu-item>
        <el-sub-menu v-for="group in displayMenus" :key="group.menuId" :index="`group-${group.menuId}`">
          <template #title>
            <el-icon v-if="menuIcons[group.path]"><component :is="menuIcons[group.path]" /></el-icon>
            <span>{{ group.menuName }}</span>
          </template>
          <el-menu-item v-for="item in group.children" :key="item.menuId" :index="item.path">
            <el-icon v-if="menuIcons[item.path]"><component :is="menuIcons[item.path]" /></el-icon>
            <span>{{ item.menuName }}</span>
          </el-menu-item>
        </el-sub-menu>
      </el-menu>
    </el-aside>
    <el-container>
      <el-header class="admin-header">
        <div class="crumb">
          <template v-for="(part, index) in crumbs" :key="part">
            <span v-if="index">/</span>
            <b v-if="index === crumbs.length - 1">{{ part }}</b>
            <span v-else>{{ part }}</span>
          </template>
        </div>
        <div class="header-actions">
        <el-dropdown trigger="click" @command="openNotice">
          <el-badge :value="inbox?.unread || 0" :hidden="!inbox?.unread" :max="99">
            <el-button class="header-bell" text circle>
              <el-icon><Bell /></el-icon>
            </el-button>
          </el-badge>
          <template #dropdown>
            <el-dropdown-menu>
              <el-dropdown-item v-if="!(inbox?.rows || []).length" disabled>暂无公告</el-dropdown-item>
              <el-dropdown-item v-for="item in inbox?.rows || []" :key="item.noticeId" :command="item.noticeId">
                {{ item.read ? item.title : `未读 · ${item.title}` }}
              </el-dropdown-item>
            </el-dropdown-menu>
          </template>
        </el-dropdown>
        <el-dropdown
          class="header-user-dropdown"
          trigger="hover"
          popper-class="header-user-popper"
          @command="onUserMenuCommand"
        >
          <div class="header-user" tabindex="0">
            <span class="header-user__avatar">{{ initial }}</span>
            <span class="header-user__meta">
              <span class="header-user__name">{{ currentUser?.nickname }}</span>
              <span class="header-user__account">{{ currentUser?.username }}</span>
            </span>
            <el-icon class="header-user__caret"><ArrowDown /></el-icon>
          </div>
          <template #dropdown>
            <el-dropdown-menu>
              <el-dropdown-item command="profile">
                <el-icon><User /></el-icon>
                个人资料
              </el-dropdown-item>
              <el-dropdown-item command="logout" divided>
                <el-icon><SwitchButton /></el-icon>
                退出
              </el-dropdown-item>
            </el-dropdown-menu>
          </template>
        </el-dropdown>
        </div>
      </el-header>
      <el-main class="admin-main">
        <slot />
      </el-main>
    </el-container>
  </el-container>
</template>
