<template>
    <view>
        <!-- pages/list/list.wxml -->
        <view class="box">
            <view class="image-container">
                <image class="circle-image" :src="avatarUrl" mode="aspectFill"></image>
            </view>
            <view class="username">{{ userName }}</view>
        </view>

        <view class="button-container" @tap="addNewRecord">
            <button class="full-width-button">+ 记一笔</button>
        </view>

        <view class="box">
            <text class="thisMonth">{{ monthIncome }}</text>
            <text class="thisMonth">{{ monthExpense }}</text>
        </view>

        <view>
            <block v-for="(item, idx) in list" :key="idx">
                <view class="listContainer" :data-id="idx" @longpress="handeEditRecord">
                    <text class="listType">{{ item.consumption_type }}</text>
                    <text class="listCost" v-if="item.is_consumption == 'no'">+{{ item.consumptions }}</text>
                    <text class="listCost" v-else>-{{ item.consumptions }}</text>
                    <text class="listTime">{{ item.consumption_time }}</text>
                    <text class="remark">{{ item.remark }}</text>
                </view>
            </block>
        </view>
        <view class="button-container">
            <text class="buttom">长按记录进行删除/修改</text>
        </view>
    </view>
</template>

<script>
import localRequest from '../../utils/request.js';
// pages/list.js
export default {
    data() {
        return {
            recordListPage: 1,
            recordListPerPage: 20,
            avatarUrl: '',
            userName: '用户名称',
            monthIncome: '本月收入：\n 0.00',
            monthExpense: '本月支出：\n 0.00',
            list: []
        };
    }
    /**
     * 生命周期函数--监听页面加载
     */,
    onLoad(options) {
        var app = getApp();
        var that = this;
        console.log('avatarPath:' + app.globalData.avatarPath);
        console.log('nickName:' + app.globalData.nickName);
        console.log('imageCache:' + app.globalData.imageCache);
        if (app.globalData.sessionId === '' || app.globalData.sessionId === null) {
            console.log('session id是空的，跳转登录');
            app.globalData.hadError = true;
            uni.reLaunch({
                url: '/miniprogram-1/pages/my/my'
            });
            return;
        }
        var avatar = app.globalData.avatarPath;
        if (app.globalData.imageCache !== '' && app.globalData.imageCache !== null && app.globalData.imageCache !== undefined) {
            uni.getFileSystemManager().getFileInfo({
                filePath: app.globalData.imageCache,
                // 替换为你的文件路径
                success: function (res) {
                    console.log('list-图片缓存存在', res);
                    avatar = app.globalData.imageCache;
                },
                fail: function (err) {
                    // 文件不存在
                    if (err.errMsg === 'getFileInfo:fail no such file or directory') {
                        console.log('list-图片缓存不存在');
                    } else {
                        console.error('list-获取文件信息失败', err);
                    }
                }
            });
        }
        this.setData({
            avatarUrl: avatar,
            userName: app.globalData.nickName
        });
        this.loadRecords();
    },
    /**
     * 生命周期函数--监听页面初次渲染完成
     */
    onReady() {},
    /**
     * 生命周期函数--监听页面显示
     */
    onShow() {
        this.loadRecords();
    },
    /**
     * 生命周期函数--监听页面隐藏
     */
    onHide() {},
    /**
     * 生命周期函数--监听页面卸载
     */
    onUnload() {},
    /**
     * 页面相关事件处理函数--监听用户下拉动作
     */
    onPullDownRefresh() {
        // console.log('用户下拉页面')
        // wx.showToast({
        //   title: '用户下拉页面！',
        //   icon: 'none', // 设置图标为 none 表示不显示图标
        //   duration: 3000 // 提示信息的持续时间，默认为1500ms
        // });
    },
    /**
     * 页面上拉触底事件的处理函数
     */
    onReachBottom() {
        console.log('获取更多记录');
        var app = getApp();
        var that = this;
        var page = this.recordListPage + 1;
        this.setData({
            recordListPage: page
        });
        var url = app.globalData.ipAddress + '/consumption/listmore';
        localRequest({
            url: url,
            // 请求的接口地址
            method: 'GET',
            // 请求方式，支持 GET 和 POST
            data: {
                sessionId: app.globalData.sessionId,
                page: page,
                per_page: this.recordListPerPage
            },
            // 请求参数
            header: {
                'content-type': 'application/json' // 请求头
            },
            success: function (res) {
                // 请求成功的回调
                console.log('list-请求消费记录成功');
                console.log(res.data);
                if (res.data.status === 'ok') {
                    let records = that.list;
                    let combinedArray = records.concat(res.data.data);
                    console.log(combinedArray);
                    that.setData({
                        list: combinedArray
                    });
                } else if (res.data.status === 'empty') {
                    uni.showToast({
                        title: '没有更多记录了！',
                        icon: 'none',
                        // 设置图标为 none 表示不显示图标
                        duration: 3000 // 提示信息的持续时间，默认为1500ms
                    });
                } else {
                    console.log('list-请求消费记录失败1');
                    //sessionId invalid or no openid
                    uni.setStorageSync('SESSIONID', '');
                    uni.setStorageSync('EXPIREDTIME', 0);
                    uni.setStorageSync('NICKNAME', '');
                    uni.setStorageSync('AVATAR', '');
                    app.globalData.hadError = true;
                    uni.reLaunch({
                        url: '/miniprogram-1/pages/my/my'
                    });
                }
            },
            fail: function (err) {
                // 请求失败的回调
                console.log('list-请求消费记录失败2');
                //sessionId invalid or no openid
                uni.setStorageSync('SESSIONID', '');
                uni.setStorageSync('EXPIREDTIME', 0);
                uni.setStorageSync('NICKNAME', '');
                uni.setStorageSync('AVATAR', '');
                app.globalData.hadError = true;
                uni.reLaunch({
                    url: '/miniprogram-1/pages/my/my'
                });
            }
        });
    },
    /**
     * 用户点击右上角分享
     */
    onShareAppMessage() {},
    methods: {
        loadRecords() {
            var app = getApp();
            var that = this;
            this.recordListPage = 1;
            var url = app.globalData.ipAddress + '/consumption/list';
            localRequest({
                url: url,
                // 请求的接口地址
                method: 'GET',
                // 请求方式，支持 GET 和 POST
                data: {
                    sessionId: app.globalData.sessionId,
                    page: 1,
                    per_page: this.recordListPerPage
                },
                // 请求参数
                header: {
                    'content-type': 'application/json' // 请求头
                },
                success: function (res) {
                    // 请求成功的回调
                    console.log('list-请求消费记录成功');
                    if (res.data.status === 'ok') {
                        var monthIncome = '本月收入：\n ' + res.data.month_income.toFixed(2);
                        var monthExpense = '本月支出：\n ' + res.data.month_cost.toFixed(2);
                        that.setData({
                            monthIncome: monthIncome,
                            monthExpense: monthExpense,
                            list: res.data.data
                        });
                    } else if (res.data.status === 'empty') {
                        var monthIncome = '本月收入：\n ' + res.data.month_income;
                        var monthExpense = '本月支出：\n ' + res.data.month_cost;
                        that.setData({
                            monthIncome: monthIncome,
                            monthExpense: monthExpense,
                            list: null
                        });
                    } else {
                        console.log('list-请求消费记录失败1');
                        //sessionId invalid or no openid
                        uni.setStorageSync('SESSIONID', '');
                        var expiredTime = +new Date();
                        uni.setStorageSync('EXPIREDTIME', expiredTime);
                        uni.setStorageSync('NICKNAME', '');
                        uni.setStorageSync('AVATAR', '');
                        app.globalData.hadError = true;
                        uni.reLaunch({
                            url: '/miniprogram-1/pages/my/my'
                        });
                    }
                },
                fail: function (err) {
                    // 请求失败的回调
                    console.log('list-请求消费记录失败2');
                    //sessionId invalid or no openid
                    uni.setStorageSync('SESSIONID', '');
                    var expiredTime = +new Date();
                    uni.setStorageSync('EXPIREDTIME', expiredTime);
                    uni.setStorageSync('NICKNAME', '');
                    uni.setStorageSync('AVATAR', '');
                    app.globalData.hadError = true;
                    uni.reLaunch({
                        url: '/miniprogram-1/pages/my/my'
                    });
                }
            });
        },
        addNewRecord: function (e) {
            // 事件处理逻辑
            console.log('点击了新增记录');
            uni.navigateTo({
                url: '/miniprogram-1/pages/add/add'
            });
        },

        handeEditRecord: function (e) {
            // 事件处理逻辑
            console.log('点击了修改记录');
            var itemId = e.currentTarget.dataset.id;
            console.log('被点击的项目index是：', itemId);
            var url = '/miniprogram-1/pages/add/modifyRecord?data=' + encodeURIComponent(JSON.stringify(this.list[itemId]));
            uni.navigateTo({
                url: url
            });
        }
    }
};
</script>
<style>
@import './list.css';
</style>
