import type { ColumnType, Generated } from 'kysely'

type Timestamp = ColumnType<Date, string | undefined, string | undefined>

export interface Database {
  sys_dept: {
    dept_id: Generated<number>
    parent_id: number
    ancestors: string
    dept_name: string
    order_num: number
    leader: string
    phone: string
    status: number
    del_flag: number
    create_time: Timestamp
  }
  sys_user: {
    user_id: Generated<number>
    dept_id: number | null
    username: string
    nickname: string
    password: string
    email: string
    phone: string
    sex: number
    status: number
    del_flag: number
    login_ip: string
    login_time: ColumnType<Date | null, Date | null, Date | null>
    create_time: Timestamp
    remark: string
  }
  sys_post: {
    post_id: Generated<number>
    post_code: string
    post_name: string
    post_sort: number
    status: number
    remark: string
    create_time: Timestamp
  }
  sys_menu: {
    menu_id: Generated<number>
    parent_id: number
    menu_name: string
    path: string
    menu_type: string
    perms: string
    icon: string
    order_num: number
    visible: number
    status: number
    create_time: Timestamp
  }
  sys_role: {
    role_id: Generated<number>
    role_name: string
    role_key: string
    role_sort: number
    data_scope: number
    status: number
    remark: string
    create_time: Timestamp
  }
  sys_user_role: {
    user_id: number
    role_id: number
  }
  sys_user_post: {
    user_id: number
    post_id: number
  }
  sys_role_menu: {
    role_id: number
    menu_id: number
  }
  sys_role_dept: {
    role_id: number
    dept_id: number
  }
  sys_dict_type: {
    dict_id: Generated<number>
    dict_name: string
    dict_type: string
    status: number
    remark: string
    create_time: Timestamp
  }
  sys_dict_data: {
    dict_code: Generated<number>
    dict_type: string
    dict_label: string
    dict_value: string
    dict_sort: number
    status: number
    remark: string
  }
  sys_config: {
    config_id: Generated<number>
    config_name: string
    config_key: string
    config_value: string
    remark: string
    create_time: Timestamp
  }
  sys_oper_log: {
    oper_id: Generated<number>
    title: string
    business_type: number
    method: string
    oper_name: string
    oper_url: string
    oper_ip: string
    oper_param: string | null
    json_result: string | null
    status: number
    error_msg: string
    cost_time: number
    oper_time: Timestamp
  }
  sys_logininfor: {
    info_id: Generated<number>
    username: string
    ipaddr: string
    status: number
    msg: string
    login_time: Timestamp
  }
  sys_session: {
    token: string
    user_id: number
    expire_time: ColumnType<Date, Date, Date>
  }
  sys_file: {
    file_id: Generated<number>
    file_name: string
    stored_name: string
    storage: string
    mime: string
    size: number
    user_id: number
    create_time: Timestamp
  }
  sys_job: {
    job_id: Generated<number>
    name: string
    payload: string
    status: number
    attempts: number
    error_msg: string
    create_time: Timestamp
    finish_time: ColumnType<Date | null, Date | null | undefined, Date | null | undefined>
  }
  sys_schedule: {
    schedule_id: Generated<number>
    name: string
    handler: string
    interval_minutes: number
    plan: string
    payload: string
    status: number
    last_run: ColumnType<Date | null, Date | null | undefined, Date | null | undefined>
    remark: string
  }
  sys_notice: {
    notice_id: Generated<number>
    title: string
    content: string
    status: number
    create_by: string
    create_time: Timestamp
  }
  sys_notice_user: {
    notice_id: number
    user_id: number
    read_time: Timestamp
  }
}
