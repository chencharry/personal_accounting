<template>
    <view>
        <scroll-view class="scrollarea" scroll-y type="list">
            <view class="container">
                <view class="userinfo">
                    <button class="avatar-wrapper" @tap="onChooseAvatar">
                        <image class="avatar" :src="userInfo.avatarUrl" mode="aspectFill"></image>
                    </button>
                    <view class="nickname-wrapper">
                        <text class="nickname-label">昵称</text>
                        <input class="nickname-input" placeholder="请输入昵称" :value="userInfo.nickName" @input="onInputChange" />
                    </view>
                </view>
                <view id="outer">
                    <button @tap="handleTap" class="button">保存昵称和头像</button>
                </view>
                <view>
                    <button @tap="goback" class="button">返回</button>
                </view>
                <view class="usermotto">
                    <text class="user-motto">{{ motto }}</text>
                </view>
            </view>
        </scroll-view>
    </view>
</template>

<script>
import * as db from '../../utils/localDb.js';
import { DEFAULT_AVATAR } from '../../utils/storage.js';

export default {
    data() {
        return {
            motto: '本地账本',
            userInfo: {
                avatarUrl: DEFAULT_AVATAR,
                nickName: ''
            }
        };
    },
    onLoad() {
        const profile = db.getProfile();
        this.userInfo = {
            avatarUrl: profile.avatar || DEFAULT_AVATAR,
            nickName: profile.nickName === '我的账本' ? '' : profile.nickName
        };
    },
    methods: {
        onChooseAvatar() {
            uni.chooseImage({
                count: 1,
                sizeType: ['compressed'],
                sourceType: ['album', 'camera'],
                success: (res) => {
                    const tempPath = res.tempFilePaths[0];
                    // App 端临时文件可能在重启后失效，保存到应用持久化目录
                    // #ifdef APP-PLUS
                    if (typeof uni.saveFile === 'function') {
                        uni.saveFile({
                            tempFilePath: tempPath,
                            success: (saved) => {
                                this.userInfo.avatarUrl = saved.savedFilePath;
                            },
                            fail: () => {
                                this.userInfo.avatarUrl = tempPath;
                            }
                        });
                        return;
                    }
                    // #endif
                    this.userInfo.avatarUrl = tempPath;
                }
            });
        },
        onInputChange(e) {
            this.userInfo.nickName = e.detail.value;
        },
        handleTap() {
            const nickName = String(this.userInfo.nickName || '').trim() || '我的账本';
            db.setProfile(nickName, this.userInfo.avatarUrl);
            uni.showToast({ title: '已保存', icon: 'success' });
            uni.reLaunch({
                url: '/miniprogram-1/pages/my/my'
            });
        },
        goback() {
            uni.reLaunch({
                url: '/miniprogram-1/pages/my/my'
            });
        }
    }
};
</script>
<style>
@import './index.css';
</style>
