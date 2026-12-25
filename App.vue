<script>
import { readDb, DEFAULT_AVATAR } from './miniprogram-1/utils/storage.js';

export default {
  globalData: {
    // 本地版本不发起网络请求；ipAddress 仅兼容旧页面中的 url 拼接写法
    ipAddress: '',
    // 保留旧字段但用本地常量占位，使页面中的登录守卫自动通过
    sessionId: 'local',
    nickName: '',
    avatarPath: DEFAULT_AVATAR,
    expiredTime: 0,
    imageCache: '',
    hadError: false
  },
  onLaunch() {
    console.log('App Launch - 本地离线版');
    const db = readDb();
    this.globalData.nickName = db.profile.nickName || '';
    this.globalData.avatarPath = db.profile.avatarPath || DEFAULT_AVATAR;
  },
  onShow() {
    console.log('App Show');
  },
  onHide() {
    console.log('App Hide');
  }
};
</script>

<style>
/*每个页面公共css */
</style>
