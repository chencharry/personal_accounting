<template>
    <view>
        <!-- pages/add/addType.wxml -->
        <view class="box">
            <text class="title">当前已有类别（长按删除）</text>
        </view>
        <view>
            <block v-for="(item, idx) in typeList" :key="idx">
                <view class="listContainer" :data-id="idx" @longpress="handeEditType">
                    <text class="listType">{{ item.consumption_type }}</text>
                    <button v-if="showDeleteButton" @tap="deleteType" class="button_right" :data-id="idx">删除</button>
                </view>
            </block>
        </view>
        <view style="height: 20px"></view>
        <view class="cash">
            <text class="cash_item_left">请输入新的类别：</text>
            <input type="text" placeholder="请输入新类别" class="cash_item_right" @blur="blur" />
        </view>
        <view style="height: 20px"></view>
        <view class="button-container">
            <block>
                <button @tap="addNewType" class="button">+添加新类别</button>
            </block>
        </view>
    </view>
</template>

<script>
import localRequest from '../../utils/request.js';
// pages/add/addType.js
export default {
    data() {
        return {
            inputType: '',
            showDeleteButton: false,
            typeList: [
                {
                    id: 1,
                    consumption_type: '餐饮'
                },
                {
                    id: 2,
                    consumption_type: '购物'
                }
            ]
        };
    }
    /**
     * 生命周期函数--监听页面加载
     */,
    onLoad(options) {
        var typeList = JSON.parse(decodeURIComponent(options.data));
        this.setData({
            typeList: typeList
        });
        console.log(this.typeList);
    },
    /**
     * 生命周期函数--监听页面初次渲染完成
     */
    onReady() {},
    /**
     * 生命周期函数--监听页面显示
     */
    onShow() {},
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
    onPullDownRefresh() {},
    /**
     * 页面上拉触底事件的处理函数
     */
    onReachBottom() {},
    /**
     * 用户点击右上角分享
     */
    onShareAppMessage() {},
    methods: {
        addNewType: function (e) {
            if (this.inputType === '') {
                uni.showToast({
                    title: '请输入新类别。金额不能为空。',
                    icon: 'none',
                    // 设置图标为 none 表示不显示图标
                    duration: 2000 // 提示信息的持续时间，默认为1500ms
                });
                return;
            }
            var app = getApp();
            var url = app.globalData.ipAddress + '/consumption/addnewtype';
            localRequest({
                url: url,
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                },
                data: {
                    //客户端发送给服务器端要带过去的数据
                    sessionId: app.globalData.sessionId,
                    consumption_type: this.inputType
                },
                success: function (res) {
                    //wx.request成功的回调
                    console.log('addNewType-response:' + res.data);
                    if (res.data.status === 'ok') {
                        console.log('addNewType-添加新类别成功');
                        uni.reLaunch({
                            url: '/miniprogram-1/pages/add/add'
                        });
                    } else if (res.data.status === 'existed') {
                        console.log('addNewType-类别已经存在');
                        uni.showToast({
                            title: '类别已经存在，请重新输入！',
                            icon: 'none',
                            // 设置图标为 none 表示不显示图标
                            duration: 3000 // 提示信息的持续时间，默认为1500ms
                        });
                        return;
                    } else {
                        uni.showToast({
                            title: '服务器出错，请稍后再试！',
                            icon: 'none',
                            // 设置图标为 none 表示不显示图标
                            duration: 3000 // 提示信息的持续时间，默认为1500ms
                        });
                        console.log('addNewType-添加类别失败1');
                        uni.reLaunch({
                            url: '/miniprogram-1/pages/my/my'
                        });
                    }
                },
                fail: function (err) {
                    // 请求失败的回调
                    console.log('addnewtype-添加类别失败2');
                    uni.showToast({
                        title: '服务器出错，请稍后再试！',
                        icon: 'none',
                        // 设置图标为 none 表示不显示图标
                        duration: 3000 // 提示信息的持续时间，默认为1500ms
                    });
                }
            });
        },

        blur: function (e) {
            let value = e.detail.value;
            this.setData({
                inputType: value
            });
            console.log('输入值是：', this.inputType);
        },

        handeEditType: function (e) {
            // 事件处理逻辑
            this.setData({
                showDeleteButton: true
            });
        },

        deleteType: function (e) {
            // 事件处理逻辑
            console.log('点击了删除');
            var itemId = e.currentTarget.dataset.id;
            console.log('被点击的项目index是：', itemId);
            var app = getApp();
            var url = app.globalData.ipAddress + '/consumption/deletetype';
            localRequest({
                url: url,
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                },
                data: {
                    //客户端发送给服务器端要带过去的数据
                    sessionId: app.globalData.sessionId,
                    id: this.typeList[itemId].id
                },
                success: function (res) {
                    //wx.request成功的回调
                    console.log('deleteType-response:' + res.data);
                    if (res.data.status === 'ok') {
                        console.log('deleteType-删除类别成功');
                        uni.reLaunch({
                            url: '/miniprogram-1/pages/add/add'
                        });
                    } else if (res.data.status === 'not existed') {
                        console.log('deleteType-类别不存在');
                        uni.showToast({
                            title: '类别不存在，请重新操作！',
                            icon: 'none',
                            // 设置图标为 none 表示不显示图标
                            duration: 3000 // 提示信息的持续时间，默认为1500ms
                        });
                        return;
                    } else {
                        uni.showToast({
                            title: '服务器出错，请稍后再试！',
                            icon: 'none',
                            // 设置图标为 none 表示不显示图标
                            duration: 3000 // 提示信息的持续时间，默认为1500ms
                        });
                        console.log('deleteType-删除类别失败1');
                        uni.reLaunch({
                            url: '/miniprogram-1/pages/my/my'
                        });
                    }
                },
                fail: function (err) {
                    // 请求失败的回调
                    console.log('deleteType-删除类别失败2');
                    uni.showToast({
                        title: '服务器出错，请稍后再试！',
                        icon: 'none',
                        // 设置图标为 none 表示不显示图标
                        duration: 3000 // 提示信息的持续时间，默认为1500ms
                    });
                }
            });
        }
    }
};
</script>
<style>
@import './addType.css';
</style>
