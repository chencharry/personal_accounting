<template>
    <view>
        <!-- pages/report/report.wxml -->
        <view class="box">
            <text class="title">查看消费记录</text>
        </view>
        <view class="space" style="height: 5px"></view>
        <view class="radio">
            <radio-group @change="radioChange" :value="radio_value" wx:for-row="4">
                <block v-for="(item, index) in radio_item" :key="index">
                    <label class="radioItem">
                        <radio :value="item.value" :checked="item.value === radio_value">{{ item.name }}</radio>
                    </label>
                </block>
            </radio-group>
        </view>
        <view class="space" style="height: 5px"></view>
        <view class="picker">
            <picker mode="date" :fields="radio_value" @change="bindDateChange">当前选择的日期： {{ date }}</picker>
        </view>

        <view class="space" style="height: 5px"></view>

        <view class="box">
            <text class="thisMonth">{{ monthIncome }}</text>
            <text class="thisMonth">{{ monthExpense }}</text>
        </view>
        <view class="space" style="height: 5px"></view>
        <view class="charts-container" v-if="showChart">
            <view class="chart-wrapper">
                <ec-canvas id="mychart-dom-line" canvas-id="mychart-line" :ec="ec_line" :forceUseOldCanvas="true"></ec-canvas>
            </view>
            <view class="chart-wrapper">
                <ec-canvas id="mychart-dom-pie" canvas-id="mychart-pie" :ec="ec_pie" :forceUseOldCanvas="true"></ec-canvas>
            </view>
            <view class="chart-wrapper">
                <ec-canvas id="mychart-dom-bar" canvas-id="mychart-bar" :ec="ec_bar" :forceUseOldCanvas="true"></ec-canvas>
            </view>
        </view>

        <view v-if="detailVisible" class="detail-mask" @tap="closeDetail">
            <view class="detail-panel" @tap.stop>
                <view class="detail-header">
                    <text class="detail-title">{{ detailType }} 消费明细</text>
                    <text class="detail-close" @tap="closeDetail">×</text>
                </view>
                <scroll-view scroll-y class="detail-list" :show-scrollbar="false">
                    <view v-if="!detailRecords.length" class="detail-empty">没有符合条件的记录</view>
                    <view v-for="(r, i) in detailRecords" :key="i" class="detail-row">
                        <text class="detail-time">{{ r.consumption_time }}</text>
                        <text class="detail-amount">-{{ r.consumptions }}</text>
                        <text class="detail-remark">{{ r.remark }}</text>
                    </view>
                </scroll-view>
            </view>
        </view>
    </view>
</template>

<script>
import localRequest from '../../utils/request.js';
import * as db from '../../utils/localDb.js';
import ecCanvas from '../../ec-canvas/ec-canvas';
import * as echarts from '../../ec-canvas/echarts';
var app = getApp();
let chart_line = null;
let chart_pie = null;
let chart_bar = null;
let barClickHandler = null;
let month_line_chart_title_text = '每日收支趋势';
let year_line_chart_title_text = '每月收支趋势';
let month_line_chart_xAxis_data = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23, 24, 25, 26, 27, 28, 29, 30, 31];
let year_line_chart_xAxis_data = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];
var line_chart_title_text = month_line_chart_title_text;
var line_chart_xAxis_data = month_line_chart_xAxis_data;
var line_chart_series_data_expense = [];
var line_chart_series_data_income = [];
var pie_char_data = [];
var bar_yAxis_data = [];
var bar_series_data = [];
var line_option = {
    title: {
        text: line_chart_title_text,
        left: 'center'
    },
    legend: {
        data: ['支出', '收入'],
        top: 30,
        left: 'center',
        backgroundColor: 'white',
        z: 100
    },
    grid: {
        containLabel: true
    },
    tooltip: {
        show: true,
        trigger: 'axis'
    },
    xAxis: {
        type: 'category',
        boundaryGap: false,
        data: line_chart_xAxis_data
        // show: false
    },
    yAxis: {
        x: 'center',
        type: 'value',
        splitLine: {
            lineStyle: {
                type: 'dashed'
            }
        }
        // show: false
    },
    series: [
        {
            name: '支出',
            type: 'line',
            smooth: true,
            data: line_chart_series_data_expense
        },
        {
            name: '收入',
            type: 'line',
            smooth: true,
            data: line_chart_series_data_income
        }
    ]
};
var pie_option = {
    title: {
        text: '消费类型统计',
        left: 'center'
    },
    backgroundColor: '#ffffff',
    series: [
        {
            label: {
                normal: {
                    fontSize: 14
                }
            },
            type: 'pie',
            center: ['50%', '50%'],
            radius: ['20%', '40%'],
            data: pie_char_data
        }
    ]
};
var bar_option = {
    tooltip: {
        show: false
    },
    legend: {
        data: ['消费列表']
    },
    grid: {
        left: 20,
        right: 20,
        bottom: 15,
        top: 40,
        containLabel: true
    },
    xAxis: [
        {
            type: 'value',
            axisLine: {
                lineStyle: {
                    color: '#999'
                }
            },
            axisLabel: {
                color: '#666'
            }
        }
    ],
    yAxis: [
        {
            type: 'category',
            axisTick: {
                show: false
            },
            data: bar_yAxis_data,
            axisLine: {
                lineStyle: {
                    color: '#999'
                }
            },
            axisLabel: {
                show: true,
                interval: 0,
                color: '#666'
            }
        }
    ],
    series: [
        {
            name: '消费列表',
            type: 'bar',
            label: {
                color: '#333',
                normal: {
                    show: true,
                    position: 'inside',
                    color: '#333'
                }
            },
            data: bar_series_data,
            itemStyle: {
                // emphasis: {
                //   color: '#37a2da'
                // }
            }
        }
    ]
};
function initLineChart(canvas, width, height, dpr) {
    console.log('initLineChart: 开始初始化折线图', {width, height, dpr});
    const chart = echarts.init(canvas, null, {
        width: width,
        height: height,
        devicePixelRatio: dpr // new
    });
    console.log('initLineChart: 创建图表实例', chart);
    canvas.setChart(chart);
    var option = {
        title: {
            text: line_chart_title_text,
            left: 'center'
        },
        legend: {
            data: ['支出', '收入'],
            top: 30,
            left: 'center',
            backgroundColor: 'white',
            z: 100
        },
        grid: {
            containLabel: true
        },
        tooltip: {
            show: true,
            trigger: 'axis'
        },
        xAxis: {
            type: 'category',
            boundaryGap: false,
            data: line_chart_xAxis_data
            // show: false
        },
        yAxis: {
            x: 'center',
            type: 'value',
            splitLine: {
                lineStyle: {
                    type: 'dashed'
                }
            }
            // show: false
        },
        series: [
            {
                name: '支出',
                type: 'line',
                smooth: true,
                data: line_chart_series_data_expense
            },
            {
                name: '收入',
                type: 'line',
                smooth: true,
                data: line_chart_series_data_income
            }
        ]
    };
    console.log('initLineChart: 设置图表选项', option);
    chart.setOption(option);
    console.log('initLineChart: 图表选项设置完成');
    chart_line = chart;
    return chart;
}
function initPieChart(canvas, width, height, dpr) {
    const chart = echarts.init(canvas, null, {
        width: width,
        height: height,
        devicePixelRatio: dpr // new
    });
    canvas.setChart(chart);
    var option = {
        title: {
            text: '消费类型统计',
            left: 'center'
        },
        backgroundColor: '#ffffff',
        series: [
            {
                label: {
                    normal: {
                        fontSize: 14
                    }
                },
                type: 'pie',
                center: ['50%', '50%'],
                radius: ['20%', '40%'],
                data: pie_char_data
            }
        ]
    };
    console.log('initPieChart');
    chart.setOption(option);
    chart_pie = chart;
    return chart;
}
function buildBarSeries(values) {
    const nums = values.map((v) => Number(v) || 0);
    const max = Math.max.apply(null, nums.concat([0]));
    return nums.map((num) => {
        const item = { value: num };
        if (num < max * 0.15) {
            item.label = {
                normal: { position: 'right', color: '#333', distance: 5 },
                position: 'right',
                color: '#333',
                distance: 5
            };
        }
        return item;
    });
}
function sortBarData(types, records) {
    const items = types.map((name, index) => ({
        name: name,
        value: Number(records[index]) || 0,
        display: records[index]
    }));
    // 类目轴把数组末项画在最上方，因此数组降序对应视觉上从上到下的升序
    items.sort((a, b) => b.value - a.value || String(b.name).localeCompare(String(a.name)));
    return {
        types: items.map((item) => item.name),
        records: items.map((item) => item.display)
    };
}
function initBarChart(canvas, width, height, dpr) {
    let chart = echarts.init(canvas, null, {
        width: width,
        height: height,
        devicePixelRatio: dpr // new
    });
    canvas.setChart(chart);
    var option = {
        tooltip: {
            show: false
        },
        legend: {
            data: ['消费列表']
        },
        grid: {
            left: 20,
            right: 20,
            bottom: 15,
            top: 40,
            containLabel: true
        },
        xAxis: [
            {
                type: 'value',
                axisLine: {
                    lineStyle: {
                        color: '#999'
                    }
                },
                axisLabel: {
                    color: '#666'
                }
            }
        ],
        yAxis: [
            {
                type: 'category',
                axisTick: {
                    show: false
                },
                data: bar_yAxis_data,
                axisLine: {
                    lineStyle: {
                        color: '#999'
                    }
                },
                axisLabel: {
                    show: true,
                    interval: 0,
                    color: '#666'
                }
            }
        ],
        series: [
            {
                name: '消费列表',
                type: 'bar',
                label: {
                    color: '#333',
                    normal: {
                        show: true,
                        position: 'inside',
                        color: '#333'
                    }
                },
                data: bar_series_data,
                itemStyle: {
                    // emphasis: {
                    //   color: '#37a2da'
                    // }
                }
            }
        ]
    };
    chart.setOption(option);
    chart.on('click', function (params) {
        if (params.componentType === 'series' && params.seriesType === 'bar' && typeof barClickHandler === 'function') {
            const name = params.name || bar_yAxis_data[params.dataIndex];
            if (name) barClickHandler(name);
        }
    });
    chart_bar = chart;
    return chart;
}
export default {
    components: {
        ecCanvas
    },
    data() {
        return {
            showChart: false,
            monthIncome: '本月收入：\n 0.00',
            monthExpense: '本月支出：\n 0.00',
            radio_value: '',
            date: '请选择日期',
            radio_item: [
                {
                    name: '按月度查看',
                    value: 'month'
                },
                {
                    name: '按年度查看',
                    value: 'year'
                }
            ],
            ec_line: {
                onInit: initLineChart
            },
            ec_pie: {
                onInit: initPieChart
            },
            ec_bar: {
                onInit: initBarChart
            },
            list: null,
            detailVisible: false,
            detailType: '',
            detailRecords: []
        };
    },
    /**
     * 生命周期函数--监听页面加载
     */
    onLoad(options) {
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
        let dt = new Date();
        let year = dt.getFullYear();
        let month = (dt.getMonth() + 1).toString().padStart(2, '0'); // 月份加1并确保两位数
        let str = `${year}-${month}`;
        this.setData({
            radio_value: this.radio_item[0].value,
            date: str
        });
        barClickHandler = (type) => this.showTypeDetail(type);
        this.getMonthlyRecords();
    },
    /**
     * 生命周期函数--监听页面初次渲染完成
     */
    onReady() {},
    /**
     * 生命周期函数--监听页面显示
     */
    onShow() {
        if (this.radio_value === 'year') {
            this.getYearlyRecords();
        } else {
            this.getMonthlyRecords();
        }
    },
    /**
     * 生命周期函数--监听页面隐藏
     */
    onHide() {},
    /**
     * 生命周期函数--监听页面卸载
     */
    onUnload() {
        barClickHandler = null;
    },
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
        showTypeDetail(type) {
            if (!type) return;
            const yearView = this.radio_value === 'year';
            const prefix = String(this.date || '').slice(0, yearView ? 4 : 7);
            const all = (db.list(1, 200000).data) || [];
            const records = all.filter((r) => {
                if ((r.consumption_type || '其他') !== type) return false;
                if (r.is_consumption !== 'yes') return false;
                return String(r.consumption_time || '').slice(0, prefix.length) === prefix;
            });
            this.detailType = type;
            this.detailRecords = records;
            this.detailVisible = true;
        },
        closeDetail() {
            this.detailVisible = false;
        },
        parseMonthlyData: function (e) {
            const data = this.list;

            // 初始化一个空对象来存储每种类型的总消费
            let consumptionSummary = {};

            // 初始化一个空对象来存储每天的总消费
            let dailyTotalExpense = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0];
            let dailyTotalIncome = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0];
            let totalExpense = 0;
            let totalIncome = 0;
            let barTypeList = [];
            let barRecordList = [];

            // 遍历数据并累加每种类型的消费及每天的总消费
            data.forEach((item) => {
                const type = String(item.consumption_type || '').trim() || '其他';
                const amount = item.consumptions;
                const part = item.consumption_time.split('-');
                const date = parseInt(part[2]);
                const is_consumption = item.is_consumption;

                if (is_consumption === 'yes') {
                    //只统计支出
                    // 累加每种类型的消费
                    if (consumptionSummary[type]) {
                        consumptionSummary[type] += amount;
                    } else {
                        consumptionSummary[type] = amount;
                    }
                }

                // 累加每天的总消费
                if (is_consumption === 'yes') {
                    dailyTotalExpense[date - 1] += amount; //数组从0开始的，日期则从1开始，所以要减1
                    totalExpense += amount;
                } else {
                    dailyTotalIncome[date - 1] += amount;
                    totalIncome += amount;
                }
            });

            let pieData = [];
            for (let key in consumptionSummary) {
                if (consumptionSummary.hasOwnProperty(key)) {
                    let value = (consumptionSummary[key] * 100) / totalExpense;
                    let name = key + ' ' + value.toFixed(1).toString() + '%';
                    let arr = {
                        value: value.toFixed(1),
                        name: name
                    };
                    pieData.push(arr);
                    barTypeList.push(key);
                    barRecordList.push(consumptionSummary[key].toFixed(2));
                }
            }
            console.log('解析月度数据');
            
            // 更新全局数据变量
            pie_char_data = pieData;
            line_chart_series_data_expense = dailyTotalExpense;
            line_chart_series_data_income = dailyTotalIncome;
            line_chart_title_text = month_line_chart_title_text;
            line_chart_xAxis_data = month_line_chart_xAxis_data;
            const sortedBarData = sortBarData(barTypeList, barRecordList);
            bar_yAxis_data = sortedBarData.types;
            bar_series_data = buildBarSeries(sortedBarData.records);
            
            // 更新图表标题和数据
            line_option.title.text = line_chart_title_text;
            line_option.xAxis.data = line_chart_xAxis_data;
            line_option.series[0].data = line_chart_series_data_expense;
            line_option.series[1].data = line_chart_series_data_income;
            
            pie_option.series[0].data = pie_char_data;
            
            bar_option.yAxis[0].data = bar_yAxis_data;
            bar_option.series[0].data = bar_series_data;
            
            this.setData({
                monthIncome: '本月收入：\n ' + totalIncome.toFixed(2),
                monthExpense: '本月支出：\n ' + totalExpense.toFixed(2),
                showChart: false
            });
            if (chart_line !== null) {
                chart_line.setOption(line_option);
                chart_pie.setOption(pie_option);
                chart_bar.setOption(bar_option, true);
            }
            this.setData({
                showChart: true
            });
        },

        bindDateChange: function (e) {
            console.log('picker 发生 change 事件，携带值为', e.detail.value);
            const value = e.detail.value;
            this.setData({
                date: value
            });
            if (this.radio_value === 'month') {
                this.setMonthShow();
            } else {
                this.setYearShow();
            }
        },

        getMonthlyRecords: function (e) {
            var that = this;
            var url = app.globalData.ipAddress + '/consumption/list/monthly';
            //console.log('getMonthlyRecords:'+ this.data.date)
            localRequest({
                url: url,
                // 请求的接口地址
                method: 'GET',
                // 请求方式，支持 GET 和 POST
                data: {
                    sessionId: app.globalData.sessionId,
                    date: this.date
                },
                // 请求参数
                header: {
                    'content-type': 'application/json' // 请求头
                },
                success: function (res) {
                    // 请求成功的回调
                    console.log('report-请求月度消费记录成功');
                    console.log(res.data);
                    if (res.data.status === 'ok') {
                        that.setData({
                            list: res.data.data,
                            showChart: true
                        });
                        that.parseMonthlyData();
                    } else if (res.data.status === 'empty') {
                        that.setData({
                            list: null,
                            showChart: false,
                            monthIncome: '本月收入：\n 0.00',
                            monthExpense: '本月支出：\n 0.00'
                        });
                    } else {
                        console.log('report-请求月度消费记录失败1');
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
                    console.log('report-请求月度消费记录失败2');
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

        /*
    data: "{"type": {"餐饮": 2129.9800000000005, "旅行": 1148.0, "水电煤": 273.0, "汽车": 916.7, "购物": 1804.66, "其他": 1030.0, "小树": 20.0, "日常": 31.2, "医疗": 82.9, "交通": 1374.5, "宁宁": 61.0, "教育": 5000.0, "娱乐": 21.0},"monthly": [{"month":1,"income":22743.0,"expense":13892.94},{"month":2,"income":0,"expense":0},{"month":3,"income":0,"expense":0},{"month":4,"income":0,"expense":0},{"month":5,"income":0,"expense":0},{"month":6,"income":0,"expense":0},{"month":7,"income":0,"expense":0},{"month":8,"income":0,"expense":0},{"month":9,"income":0,"expense":0},{"month":10,"income":0,"expense":0},{"month":11,"income":0,"expense":0},{"month":12,"income":0,"expense":0}]}"
    status: "ok"
    */
        parseYearlyData: function (e) {
            let monthlyTotalExpense = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0];
            let monthlyTotalIncome = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0];
            let totalExpense = 0;
            let totalIncome = 0;
            let parsedData = JSON.parse(this.list);
            let barTypeList = [];
            let barRecordList = [];
            console.log(parsedData);
            parsedData.monthly.forEach((item) => {
                //console.log(item);
                totalExpense += item.expense;
                totalIncome += item.income;
                monthlyTotalExpense[item.month - 1] = item.expense;
                monthlyTotalIncome[item.month - 1] = item.income;
            });
            let pieData = [];
            for (let key in parsedData.type) {
                if (parsedData.type.hasOwnProperty(key)) {
                    // 检查属性是否是对象自身的属性，而不是原型链上的
                    const typeName = String(key || '').trim() || '其他';
                    let value = (parsedData.type[key] * 100) / totalExpense;
                    let name = typeName + ' ' + value.toFixed(1).toString() + '%';
                    let arr = {
                        value: value.toFixed(1),
                        name: name
                    };
                    //console.log(arr);
                    pieData.push(arr);
                    barTypeList.push(typeName);
                    barRecordList.push(parsedData.type[key].toFixed(2));
                }
            }
            pie_char_data = pieData;
            //console.log(pieData);
            //console.log(monthlyTotalExpense);
            //console.log(monthlyTotalIncome);
            console.log('解析年度数据');
            line_chart_series_data_expense = monthlyTotalExpense;
            line_chart_series_data_income = monthlyTotalIncome;
            line_chart_title_text = year_line_chart_title_text;
            line_chart_xAxis_data = year_line_chart_xAxis_data;
            const sortedBarData = sortBarData(barTypeList, barRecordList);
            bar_yAxis_data = sortedBarData.types;
            bar_series_data = buildBarSeries(sortedBarData.records);
            
            // 更新图表标题和数据
            line_option.title.text = line_chart_title_text;
            line_option.xAxis.data = line_chart_xAxis_data;
            line_option.series[0].data = line_chart_series_data_expense;
            line_option.series[1].data = line_chart_series_data_income;
            
            pie_option.series[0].data = pie_char_data;
            
            bar_option.yAxis[0].data = bar_yAxis_data;
            bar_option.series[0].data = bar_series_data;
            
            this.setData({
                monthIncome: '本年收入：\n ' + totalIncome.toFixed(2),
                monthExpense: '本年支出：\n ' + totalExpense.toFixed(2),
                showChart: false
            });
            if (chart_line !== null) {
                chart_line.setOption(line_option);
                chart_pie.setOption(pie_option);
                chart_bar.setOption(bar_option, true);
            }
            this.setData({
                showChart: true
            });
        },

        getYearlyRecords: function (e) {
            var that = this;
            var url = app.globalData.ipAddress + '/consumption/list/yearly';
            localRequest({
                url: url,
                // 请求的接口地址
                method: 'GET',
                // 请求方式，支持 GET 和 POST
                data: {
                    sessionId: app.globalData.sessionId,
                    date: this.date
                },
                // 请求参数
                header: {
                    'content-type': 'application/json' // 请求头
                },
                success: function (res) {
                    // 请求成功的回调
                    console.log('report-请求年度消费记录成功');
                    //console.log(res.data)
                    if (res.data.status === 'ok') {
                        that.setData({
                            list: res.data.data,
                            showChart: true
                        });
                        that.parseYearlyData();
                    } else if (res.data.status === 'empty') {
                        that.setData({
                            list: null,
                            showChart: false,
                            monthIncome: '本年收入：\n 0.00',
                            monthExpense: '本年支出：\n 0.00'
                        });
                    } else {
                        console.log('report-请求年度消费记录失败1');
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
                    console.log('report-请求年度消费记录失败2');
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

        setMonthShow: function (e) {
            this.getMonthlyRecords();
        },

        setYearShow: function (e) {
            this.getYearlyRecords();
        },

        radioChange: function (e) {
            console.log('radioChange选中的值：', e.detail.value);
            this.setData({
                radio_value: e.detail.value
            });
            if (this.radio_value === 'month') {
                let dt = new Date();
                let year = dt.getFullYear();
                let month = (dt.getMonth() + 1).toString().padStart(2, '0'); // 月份加1并确保两位数
                let str = `${year}-${month}`;
                console.log('radioChange-date set to' + str);
                this.setData({
                    date: str
                });
                this.setMonthShow();
            } else {
                let dt = new Date();
                let year = dt.getFullYear();
                console.log('radioChange-date set to' + year);
                this.setData({
                    date: year
                });
                this.setYearShow();
            }
        }
    }
};
</script>
<style>
@import './report.css';
</style>