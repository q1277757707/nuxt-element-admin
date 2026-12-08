export interface CurrentUser {
  userId: number
  username: string
  nickname: string
  deptId: number | null
  deptName: string
  admin: boolean
  perms: string[]
}

export interface Dept {
  deptId: number
  parentId: number
  deptName: string
  orderNum: number
  leader: string
  phone: string
  status: number
  createTime: string
}

export interface Post {
  postId: number
  postCode: string
  postName: string
  postSort: number
  status: number
  remark: string
  createTime: string
}

export interface NavMenuChild {
  menuId: number
  menuName: string
  path: string
}

export interface NavMenu {
  menuId: number
  menuName: string
  path: string
  children: NavMenuChild[]
}

export interface DashboardStats {
  userCount: number
  deptCount: number
  roleCount: number
  operErrorCount: number
  loginFailCount: number
  operations: Array<{
    operId: number
    title: string
    operName: string
    status: number
    errorMsg: string
    operTime: string
  }>
  logins: Array<{
    infoId: number
    username: string
    status: number
    msg: string
    loginTime: string
  }>
}

export interface Menu {
  menuId: number
  parentId: number
  menuName: string
  path: string
  menuType: 'M' | 'C' | 'F'
  perms: string
  icon: string
  orderNum: number
  visible: number
  status: number
}

export interface Role {
  roleId: number
  roleName: string
  roleKey: string
  roleSort: number
  dataScope: number
  status: number
  remark: string
  createTime: string
  menuIds?: number[]
  deptIds?: number[]
}

export interface DictType {
  dictId: number
  dictName: string
  dictType: string
  status: number
  remark: string
  createTime: string
}

export interface DictData {
  dictCode: number
  dictType: string
  dictLabel: string
  dictValue: string
  dictSort: number
  status: number
  remark: string
}

export interface SysConfig {
  configId: number
  configName: string
  configKey: string
  configValue: string
  remark: string
  createTime: string
}

export interface OperLog {
  operId: number
  title: string
  businessType: number
  businessName?: string
  method: string
  operName: string
  operUrl: string
  operIp: string
  operParam: string
  jsonResult: string
  status: number
  errorMsg: string
  costTime: number
  operTime: string
}

export interface LoginLog {
  infoId: number
  username: string
  ipaddr: string
  status: number
  msg: string
  loginTime: string
}

export interface PageResult<T> {
  rows: T[]
  total: number
}
