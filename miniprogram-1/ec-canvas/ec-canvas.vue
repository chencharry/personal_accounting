<template>
    <view class="ec-canvas-container">
        <!-- 新的：接口对其了H5 -->
        <canvas
            v-if="isUseNewCanvas"
            type="2d"
            class="ec-canvas"
            :canvas-id="canvasId"
            @init="init"
            @touchstart="parseEventDynamicCode($event, ec.disableTouch ? '' : 'touchStart')"
            @touchmove="parseEventDynamicCode($event, ec.disableTouch ? '' : 'touchMove')"
            @touchend="parseEventDynamicCode($event, ec.disableTouch ? '' : 'touchEnd')"
        ></canvas>
        <!-- 旧的 -->
        <canvas
            v-else
            class="ec-canvas"
            :canvas-id="canvasId"
            @init="init"
            @touchstart="parseEventDynamicCode($event, ec.disableTouch ? '' : 'touchStart')"
            @touchmove="parseEventDynamicCode($event, ec.disableTouch ? '' : 'touchMove')"
            @touchend="parseEventDynamicCode($event, ec.disableTouch ? '' : 'touchEnd')"
        ></canvas>
    </view>
</template>

<script>
import WxCanvas from './wx-canvas';
import * as echarts from './echarts';
let ctx;
export default {
    data() {
        return {
            isUseNewCanvas: false
        };
    },
    props: {
        canvasId: {
            type: String,
            default: 'ec-canvas'
        },
        ec: {
            type: Object
        },
        forceUseOldCanvas: {
            type: Boolean,
            default: false
        }
    },
    watch: {
        forceUseOldCanvas: function(newVal) {
            console.log('watch forceUseOldCanvas: ' + newVal);
        }
    },
    mounted() {
        // 处理小程序 ready 生命周期
        this.$nextTick(() => this.ready());
    },
    methods: {
        ready: function () {
            // Disable prograssive because drawImage doesn't support DOM as parameter
            // See https://developers.weixin.qq.com/miniprogram/dev/api/canvas/CanvasContext.drawImage.html
            echarts.registerPreprocessor((option) => {
                if (option && option.series) {
                    if (option.series.length > 0) {
                        option.series.forEach((series) => {
                            series.progressive = 0;
                        });
                    } else if (typeof option.series === 'object') {
                        option.series.progressive = 0;
                    }
                }
            });
            if (!this.ec) {
                console.warn('组件需绑定 ec 变量，例：<ec-canvas id="mychart-dom-bar" canvas-id="mychart-bar" ec="{{ ec }}"></ec-canvas>');
                return;
            }
            if (!this.ec.lazyLoad) {
                this.init();
            }
        },

        init: function (callback) {
            const canUseNewCanvas = true;
            const forceUseOldCanvas = this.forceUseOldCanvas;
            const isUseNewCanvas = canUseNewCanvas && !forceUseOldCanvas;
            console.log('init: forceUseOldCanvas=' + forceUseOldCanvas + ', isUseNewCanvas=' + isUseNewCanvas);
            this.setData({
                isUseNewCanvas
            });
            if (forceUseOldCanvas && canUseNewCanvas) {
                console.warn('开发者强制使用旧canvas,建议关闭');
            }
            if (isUseNewCanvas) {
                // console.log('微信基础库版本大于2.9.0，开始使用<canvas type="2d"/>');
                // 2.9.0 可以使用 <canvas type="2d"></canvas>
                this.initByNewWay(callback);
            } else {
                // 使用旧的canvas初始化方式
                console.log('init: using old canvas way');
                this.initByOldWay(callback);
            }
        },

        initByOldWay(callback) {
            // 1.9.91 <= version < 2.9.0：原来的方式初始化
            ctx = uni.createCanvasContext(this.canvasId, this);
            const canvas = new WxCanvas(ctx, this.canvasId, false);
            if (echarts.setPlatformAPI) {
                echarts.setPlatformAPI({
                    createCanvas: () => canvas
                });
            } else {
                echarts.setCanvasCreator(() => canvas);
            }
            // const canvasDpr = wx.getSystemInfoSync().pixelRatio // 微信旧的canvas不能传入dpr
            const canvasDpr = 1;
            
            // 添加延迟确保元素已经渲染完成
            setTimeout(() => {
                var query = uni.createSelectorQuery().in(this);
                query
                    .select('.ec-canvas')
                    .boundingClientRect((res) => {
                        console.log('initByOldWay: 获取canvas尺寸', res);
                        if (res) {
                            // 如果高度为0，手动设置为300px
                            if (res.height === 0) {
                                res.height = 300;
                            }
                            // 显式设置canvas实例的宽高
                            canvas.width = res.width;
                            canvas.height = res.height;
                        }
                        if (typeof callback === 'function') {
                            this.chart = callback(canvas, res.width, res.height, canvasDpr);
                        } else if (this.ec && typeof this.ec.onInit === 'function') {
                            this.chart = this.ec.onInit(canvas, res.width, res.height, canvasDpr);
                        } else {
                            this.$emit('init', {
                                detail: {
                                    canvas: canvas,
                                    width: res.width,
                                    height: res.height,
                                    canvasDpr: canvasDpr // 增加了dpr，可方便外面echarts.init
                                }
                            });
                        }
                    })
                    .exec();
            }, 100); // 100ms延迟
        },

        initByNewWay(callback) {
            // version >= 2.9.0：使用新的方式初始化
            const query = uni.createSelectorQuery().in(this);
            query
                .select('.ec-canvas')
                .fields({
                    node: true,
                    size: true
                })
                .exec((res) => {
                    if (!res || !res[0] || !res[0].node) {
                        console.warn('canvas node not found, fallback to old canvas way');
                        this.setData({ isUseNewCanvas: false });
                        this.initByOldWay(callback);
                        return;
                    }
                    const canvasNode = res[0].node;
                    if (!canvasNode || typeof canvasNode.getContext !== 'function') {
                        console.warn('canvasNode.getContext is not a function, fallback to old canvas way');
                        this.setData({ isUseNewCanvas: false });
                        this.initByOldWay(callback);
                        return;
                    }
                    this.canvasNode = canvasNode;
                    const windowInfo = uni.getWindowInfo();
                    const canvasDpr = windowInfo.pixelRatio;
                    const canvasWidth = res[0].width;
                    const canvasHeight = res[0].height;
                    const ctx = canvasNode.getContext('2d');
                    const canvas = new WxCanvas(ctx, this.canvasId, true, canvasNode);
                    if (echarts.setPlatformAPI) {
                        echarts.setPlatformAPI({
                            createCanvas: () => canvas,
                            loadImage: (src, onload, onerror) => {
                                if (canvasNode.createImage) {
                                    const image = canvasNode.createImage();
                                    image.onload = onload;
                                    image.onerror = onerror;
                                    image.src = src;
                                    return image;
                                }
                                console.error('加载图片依赖 `Canvas.createImage()` API，要求小程序基础库版本在 2.7.0 及以上。');
                                // PENDING fallback?
                            }
                        });
                    } else {
                        echarts.setCanvasCreator(() => canvas);
                    }
                    if (typeof callback === 'function') {
                        this.chart = callback(canvas, canvasWidth, canvasHeight, canvasDpr);
                    } else if (this.ec && typeof this.ec.onInit === 'function') {
                        this.chart = this.ec.onInit(canvas, canvasWidth, canvasHeight, canvasDpr);
                    } else {
                        this.$emit('init', {
                            detail: {
                                canvas: canvas,
                                width: canvasWidth,
                                height: canvasHeight,
                                dpr: canvasDpr
                            }
                        });
                    }
                });
        },

        canvasToTempFilePath(opt) {
            if (this.isUseNewCanvas) {
                // 新版
                const query = uni.createSelectorQuery().in(this);
                query
                    .select('.ec-canvas')
                    .fields({
                        node: true,
                        size: true
                    })
                    .exec((res) => {
                        const canvasNode = res[0].node;
                        opt.canvas = canvasNode;
                        uni.canvasToTempFilePath(opt);
                    });
            } else {
                // 旧的
                if (!opt.canvasId) {
                    opt.canvasId = this.canvasId;
                }
                ctx.draw(true, () => {
                    uni.canvasToTempFilePath(opt, this);
                });
            }
        },

        touchStart(e) {
            if (this.chart && e.touches.length > 0) {
                var touch = e.touches[0];
                var handler = this.chart.getZr().handler;
                handler.dispatch('mousedown', {
                    zrX: touch.x,
                    zrY: touch.y,
                    preventDefault: () => {},
                    stopImmediatePropagation: () => {},
                    stopPropagation: () => {}
                });
                handler.dispatch('mousemove', {
                    zrX: touch.x,
                    zrY: touch.y,
                    preventDefault: () => {},
                    stopImmediatePropagation: () => {},
                    stopPropagation: () => {}
                });
                handler.processGesture(wrapTouch(e), 'start');
            }
        },

        touchMove(e) {
            if (this.chart && e.touches.length > 0) {
                var touch = e.touches[0];
                var handler = this.chart.getZr().handler;
                handler.dispatch('mousemove', {
                    zrX: touch.x,
                    zrY: touch.y,
                    preventDefault: () => {},
                    stopImmediatePropagation: () => {},
                    stopPropagation: () => {}
                });
                handler.processGesture(wrapTouch(e), 'change');
            }
        },

        touchEnd(e) {
            if (this.chart) {
                const touch = e.changedTouches ? e.changedTouches[0] : {};
                var handler = this.chart.getZr().handler;
                handler.dispatch('mouseup', {
                    zrX: touch.x,
                    zrY: touch.y,
                    preventDefault: () => {},
                    stopImmediatePropagation: () => {},
                    stopPropagation: () => {}
                });
                handler.dispatch('click', {
                    zrX: touch.x,
                    zrY: touch.y,
                    preventDefault: () => {},
                    stopImmediatePropagation: () => {},
                    stopPropagation: () => {}
                });
                handler.processGesture(wrapTouch(e), 'end');
            }
        }
    },
    created: function () {}
};
function wrapTouch(event) {
    for (let i = 0; i < event.touches.length; ++i) {
        const touch = event.touches[i];
        touch.offsetX = touch.x;
        touch.offsetY = touch.y;
    }
    return event;
}
</script>
<style>
@import './ec-canvas.css';
</style>







