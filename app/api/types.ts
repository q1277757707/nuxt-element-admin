export interface MenuNavGroup {
  menuId: number
  menuName: string
  path: string
  children: Array<{
    menuId: number
    menuName: string
    path: string
  }>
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
