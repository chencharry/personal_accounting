<template>
    <view>
        <!-- pages/add/add.wxml -->
        <page-meta>
            <navigation-bar title="添加新记录" :back="true" color="black" background="#FFF"></navigation-bar>
        </page-meta>
        <view class="box">
            <text class="title">添加新的消费记录</text>
        </view>
        <view style="height: 20px"></view>
        <view class="radio">
            <radio-group @change="radioChange" :value="is_consumption" wx:for-row="4">
                <block v-for="(item, index) in is_consumption_item" :key="index">
                    <label class="radioItem">
                        <radio :value="item.value" :checked="item.value === is_consumption">{{ item.name }}</radio>
                    </label>
                </block>
            </radio-group>
        </view>
        <view style="height: 20px"></view>
        <view class="radio">
            <radio-group @change="typeChange" :value="selected_type" wx:for-row="4">
                <block v-for="(item, index) in typeList" :key="index">
                    <label class="radioItem">
                        <radio :value="item.consumption_type" :checked="item.consumption_type === selected_type">{{ item.consumption_type }}</radio>
                    </label>
                </block>
            </radio-group>
        </view>
        <view style="height: 10px"></view>
        <view>
            <button @tap="addNewType" class="buttonNewType">+添加/删除类别</button>
        </view>
        <view style="height: 70px"></view>
        <view class="cash">
            <text class="cash_item_left">选择的消费类别：</text>
            <text class="cash_item_center">{{ selected_type }}</text>
            <input type="digit" placeholder="请输入金额" class="cash_item_right" @input="onInput" />
        </view>
        <view style="height: 20px"></view>
        <view>
            <picker mode="date" @change="bindDateChange">
                <view class="picker">当前选择的日期：{{ date }}</view>
            </picker>
        </view>
        <view class="input_container">
            <input class="input-flex-grow" type="text" placeholder="请输入备注" :value="remark" @input="remarkInputChange" @focus="onRemarkFocus" @blur="onRemarkBlur" />
        </view>
        <view v-if="showRemarkSuggestions && recentRemarks.length" class="remark_suggestions">
            <view class="remark_suggestion_item" v-for="(item, index) in recentRemarks" :key="index" @tap="chooseRemark(item)">
                <text>{{ item }}</text>
            </view>
        </view>
        <view style="height: 20px"></view>
        <view class="button-container">
            <block>
                <button @tap="addNewRecord" class="button">√添加新记录</button>
            </block>
        </view>
    </view>
</template>

<script>
import localRequest from '../../utils/request.js';
// pages/add/add.js
export default {
    data() {
        return {
            is_consumption: '',
            is_consumption_item: [
                {
                    name: '支出',
                    value: 'yes'
                },
                {
                    name: '收入',
                    value: 'no'
                }
            ],
            typeList: [
                {
                    id: 1,
                    consumption_type: '餐饮'
                },
                {
                    id: 2,
                    consumption_type: '购物'
                }
            ],
            selected_type: '请先添加类别',
            inputCash: 0,
            remark: '',
            recentRemarks: [],
            showRemarkSuggestions: false,
            date: '请选择日期'
        };
    }
    /**
     * 生命周期函数--监听页面加载
     */,
    onLoad(options) {
        var that = this;
        var app = getApp();
        if (app.globalData.sessionId === '' || app.globalData.sessionId === undefined) {
            console.log('add-sessionId is null');
            uni.reLaunch({
                url: '/miniprogram-1/pages/my/my'
            });
        } else {
            let dt = new Date();
            let year = dt.getFullYear();
            let month = (dt.getMonth() + 1).toString().padStart(2, '0'); // 月份加1并确保两位数
            let day = dt.getDate().toString().padStart(2, '0'); // 确保日期为两位数
            let str = `${year}-${month}-${day}`;
            this.setData({
                is_consumption: this.is_consumption_item[0].value,
                date: str
            });
            var url = app.globalData.ipAddress + '/consumption/type';
            localRequest({
                url: url,
                // 请求的接口地址
                method: 'GET',
                // 请求方式，支持 GET 和 POST
                data: {
                    sessionId: app.globalData.sessionId
                },
                // 请求参数
                header: {
                    'content-type': 'application/json' // 请求头
                },
                success: function (res) {
                    // 请求成功的回调
                    console.log('add-请求消费类型成功');
                    console.log(res.data);
                    if (res.data.status === 'ok') {
                        if (res.data.data.length !== 0) {
                            that.setData({
                                typeList: res.data.data
                            });
                            if (that.typeList !== null) {
                                that.setData({
                                    selected_type: res.data.data[0].consumption_type
                                });
                                console.log('add-selected tye:', that.selected_type);
                            }
                        } else {
                            console.log('add-请求消费类型为空');
                            that.setData({
                                typeList: null
                            });
                        }
                    } else if (res.data.status === 'empty') {
                        console.log('add-请求消费类型数量为0');
                    } else {
                        console.log('add-请求消费类型失败1');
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
                    console.log('add-请求消费类型失败2');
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
        }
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
        radioChange: function (e) {
            console.log('radioChange选中的值：', e.detail.value);
            this.setData({
                is_consumption: e.detail.value
            });
        },

        onInput: function (e) {
            //console.log('输入框失焦');
            let value = e.detail.value;
            // 移除多余的前导零和小数点
            value = parseFloat(value).toFixed(2); // 强制保留两位小数
            this.setData({
                inputCash: value
            });
            console.log('输入值是：', this.inputCash);
        },

        typeChange: function (e) {
            console.log('typeChange选中的值：', e.detail.value);
            this.setData({
                selected_type: e.detail.value
            });
        },

        remarkInputChange: function (e) {
            // 获取输入框当前的值
            const value = e.detail.value;
            // 可以在这里处理用户的输入，例如更新页面上的其他组件
            //console.log('用户输入的内容是：', value);
            this.setData({
                remark: value
            });
        },

        onRemarkFocus: function () {
            if (this.remarkBlurTimer) {
                clearTimeout(this.remarkBlurTimer);
                this.remarkBlurTimer = null;
            }
            var app = getApp();
            var that = this;
            localRequest({
                url: (app.globalData.ipAddress || '') + '/consumption/recentremarks',
                method: 'GET',
                data: {
                    sessionId: app.globalData.sessionId,
                    limit: 6
                },
                success: function (res) {
                    const remarks = res.data && res.data.status === 'ok' ? res.data.data : [];
                    that.setData({
                        recentRemarks: remarks || [],
                        showRemarkSuggestions: !!(remarks && remarks.length)
                    });
                },
                fail: function () {
                    that.setData({
                        recentRemarks: [],
                        showRemarkSuggestions: false
                    });
                }
            });
        },

        onRemarkBlur: function () {
            var that = this;
            if (this.remarkBlurTimer) {
                clearTimeout(this.remarkBlurTimer);
            }
            this.remarkBlurTimer = setTimeout(function () {
                that.setData({
                    showRemarkSuggestions: false
                });
                that.remarkBlurTimer = null;
            }, 200);
        },

        chooseRemark: function (remark) {
            if (this.remarkBlurTimer) {
                clearTimeout(this.remarkBlurTimer);
                this.remarkBlurTimer = null;
            }
            this.setData({
                remark: remark,
                showRemarkSuggestions: false
            });
        },

        bindDateChange: function (e) {
            //console.log('picker 发生 change 事件，携带值为', e.detail.value)
            this.setData({
                date: e.detail.value
            });
        },

        addNewType: function (e) {
            console.log('增加新类别');
            var url = '/miniprogram-1/pages/add/addType?data=' + encodeURIComponent(JSON.stringify(this.typeList));
            uni.navigateTo({
                url: url
            });
        },

        addNewRecord: function (e) {
            if (this.inputCash === 0) {
                uni.showToast({
                    title: '请输入金额。金额不能为0。',
                    icon: 'none',
                    // 设置图标为 none 表示不显示图标
                    duration: 2000 // 提示信息的持续时间，默认为1500ms
                });
                return;
            }
            if (this.selected_type === '请先添加类别') {
                uni.showToast({
                    title: '请先添加类别!',
                    icon: 'none',
                    // 设置图标为 none 表示不显示图标
                    duration: 2000 // 提示信息的持续时间，默认为1500ms
                });
                return;
            }
            var app = getApp();
            const now = new Date();
            const hours = now.getHours(); // 获取小时
            const minutes = now.getMinutes(); // 获取分钟
            const seconds = now.getSeconds(); // 获取秒数
            const formattedTime = this.date + ` ${hours.toString().padStart(2, '0')}:${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`;
            console.log('提交的时间：', formattedTime);
            var url = app.globalData.ipAddress + '/consumption/addnewrecord';
            localRequest({
                url: url,
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                },
                data: {
                    //客户端发送给服务器端要带过去的数据
                    sessionId: app.globalData.sessionId,
                    consumption_type: this.selected_type,
                    is_consumption: this.is_consumption,
                    consumptions: this.inputCash,
                    remark: this.remark,
                    consumption_time: formattedTime
                },
                success: function (res) {
                    //wx.request成功的回调
                    console.log('add-response:' + res.data);
                    if (res.data.status == 'ok') {
                        console.log('add-添加消费记录成功');
                        uni.showToast({
                            title: '添加记录成功！',
                            icon: 'none',
                            // 设置图标为 none 表示不显示图标
                            duration: 3000 // 提示信息的持续时间，默认为1500ms
                        });
                        uni.reLaunch({
                            url: '/miniprogram-1/pages/list/list'
                        });
                    } else {
                        uni.showToast({
                            title: '服务器出错，请稍后再试！',
                            icon: 'none',
                            // 设置图标为 none 表示不显示图标
                            duration: 3000 // 提示信息的持续时间，默认为1500ms
                        });
                        console.log('add-添加消费记录失败1');
                        uni.reLaunch({
                            url: '/miniprogram-1/pages/my/my'
                        });
                    }
                },
                fail: function (err) {
                    // 请求失败的回调
                    console.log('add-添加消费记录失败2');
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
@import './add.css';
</style>
