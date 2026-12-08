import { listPosts, listPostOptions, createPost, updatePost, removePost } from '@@/server/services/system/post'
import { group } from '@@/server/kernel/router'
import { userFormPerms } from './user'

export function registerPostRoutes() {
  group('/api/system/post', (route) => {
    route.get('/options', listPostOptions, ['system:post:list', ...userFormPerms])
    route.get('/', listPosts, 'system:post:list')
    route.post('/', '岗位管理', createPost, 'system:post:add')
    route.put('/', '岗位管理', updatePost, 'system:post:edit')
    route.delete('/:id', '岗位管理', 'postId', removePost, 'system:post:remove')
  })
}