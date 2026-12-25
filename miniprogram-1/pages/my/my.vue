<template>
    <view>
        <!-- pages/my/my.wxml -->
        <view class="box">
            <view class="image-container">
                <image class="circle-image" :src="avatarUrl" mode="aspectFill"></image>
            </view>
            <view class="username">{{ userName }}</view>
        </view>

        <view style="margin: 20rpx 24rpx; background:#fff; border-radius:16rpx; padding:24rpx; font-size:28rpx; color:#333;">
            <view style="font-weight:bold; margin-bottom:12rpx;">本地数据概况</view>
            <view>账单记录：{{ overview.recordCount }} 条　类别：{{ overview.typeCount }} 个</view>
            <view>时间范围：{{ overview.range }}</view>
            <view>上次导出：{{ overview.lastExportAt || '从未导出' }}</view>
            <view>上次导入：{{ overview.lastImportAt || '从未导入' }}</view>
        </view>

        <view class="button-container">
            <button class="full-width-button" @tap="exportJson">导出数据（JSON 完整备份）</button>
            <button class="full-width-button" @tap="exportCsv">导出账单表格（CSV）</button>
            <button class="full-width-button" @tap="openImport">导入数据</button>
            <button class="full-width-button" @tap="changeNickname">更改昵称和头像</button>
            <button class="full-width-button" @tap="clearData">清空数据</button>
            <button v-if="canRollback" class="full-width-button" @tap="rollbackData">恢复清空前数据</button>
        </view>

        <view style="margin: 24rpx; font-size:24rpx; color:#888; line-height:1.7;">
            本版本为纯本地离线版，所有数据只保存在这台设备上，不会上传到任何服务器。<br />
            导出的备份文件保存在手机「下载/记账备份」目录，请定期导出并自行保管。<br />
            导入前会自动备份当前数据；换机或重装后可用备份文件恢复。
        </view>

        <view class="version">版本 {{ appVersion || '未知' }}</view>

        <view v-if="showImport" style="position:fixed;left:0;top:0;right:0;bottom:0;background:rgba(0,0,0,0.45);z-index:1000;display:flex;align-items:center;justify-content:center;">
            <view style="width:90%;max-height:80%;background:#fff;border-radius:16rpx;padding:24rpx;display:flex;flex-direction:column;">
                <view style="display:flex;justify-content:space-between;align-items:center;margin-bottom:16rpx;">
                    <view style="font-size:32rpx;font-weight:bold;">导入数据</view>
                    <view style="font-size:36rpx;color:#999;" @tap="showImport = false">×</view>
                </view>

                <scroll-view scroll-y style="max-height:420rpx;">
                    <view style="font-size:26rpx;color:#666;margin-bottom:10rpx;">手机「下载/记账备份」目录中的备份文件：</view>
                    <view v-if="!fileList.length" style="font-size:26rpx;color:#999;padding:20rpx 0;">没有找到备份文件。可点下方「从手机文件选择」直接选任意目录的 json，或粘贴备份文本。</view>
                    <view v-for="(file, index) in fileList" :key="index"
                        style="padding:16rpx;border-bottom:1rpx solid #eee;font-size:26rpx;color:#333;"
                        @tap="selectFile(file)">
                        {{ file.name }}　<text style="color:#999;">{{ formatSize(file.size) }}</text>
                    </view>

                    <view style="margin-top:24rpx;font-size:26rpx;color:#666;">也可以手动指定备份：</view>
                    <button size="mini" style="margin-top:10rpx;" @tap="pickFileFromSystem">从手机文件选择（任意目录）</button>
                    <view style="margin-top:16rpx;font-size:24rpx;color:#999;">或直接粘贴备份 JSON 文本：</view>
                    <textarea v-model="pasteText" placeholder="在此粘贴备份 JSON 文本"
                        style="width:100%;height:140rpx;margin-top:10rpx;padding:12rpx;box-sizing:border-box;background:#f7f7f7;font-size:24rpx;" />
                    <button size="mini" style="margin-top:10rpx;" @tap="readPasted">读取粘贴内容</button>

                    <view v-if="preview" style="margin-top:20rpx;padding:16rpx;background:#f0f8ff;border-radius:12rpx;font-size:26rpx;color:#333;">
                        <view v-if="selectedFile">所选文件：{{ selectedFile.name }}</view>
                        <view>备份时间：{{ preview.exportedAt || '未知' }}</view>
                        <view>记录 {{ preview.recordCount }} 条，类别 {{ preview.typeCount }} 个</view>
                    </view>
                </scroll-view>

                <view style="display:flex;margin-top:20rpx;">
                    <button style="flex:1;margin-right:10rpx;" @tap="doImport('merge')">合并导入</button>
                    <button style="flex:1;margin-left:10rpx;" @tap="doImport('overwrite')">覆盖导入</button>
                </view>
                <view style="font-size:22rpx;color:#999;margin-top:12rpx;line-height:1.6;">
                    合并：相同记录自动跳过；覆盖：清空当前数据后写入，可在本页恢复。
                </view>
            </view>
        </view>
    </view>
</template>

<script>
import backup from '../../utils/backup.js';
import * as db from '../../utils/localDb.js';
import { DEFAULT_AVATAR } from '../../utils/storage.js';
import manifest from '../../../manifest.json';

export default {
    data() {
        return {
            avatarUrl: DEFAULT_AVATAR,
            userName: '我的账本',
            overview: { recordCount: 0, typeCount: 0, range: '暂无记录', lastExportAt: '', lastImportAt: '' },
            canRollback: false,
            showImport: false,
            fileList: [],
            pasteText: '',
            preview: null,
            parsed: null,
            selectedFile: null,
            appVersion: manifest.versionName || ''
        };
    },
    onLoad() {
        this.refresh();
    },
    onShow() {
        this.refresh();
    },
    methods: {
        refresh() {
            const profile = db.getProfile();
            this.avatarUrl = profile.avatar || DEFAULT_AVATAR;
            this.userName = profile.nickName || '我的账本';
            this.overview = db.overview();
            this.canRollback = !!uni.getStorageSync('LEDGER_AUTO_BACKUP');
        },
        changeNickname() {
            uni.navigateTo({
                url: '/miniprogram-1/pages/index/index'
            });
        },
        formatSize(size) {
            const n = Number(size) || 0;
            return n > 1024 ? (n / 1024).toFixed(1) + ' KB' : n + ' B';
        },
        exportJson() {
            uni.showLoading({ title: '正在导出...' });
            backup.exportToFile().then((res) => {
                uni.hideLoading();
                this.refresh();
                uni.showModal({
                    title: '导出成功',
                    content: '文件：' + res.name + '\n位置：' + res.path,
                    showCancel: false
                });
            }).catch((err) => {
                uni.hideLoading();
                uni.showToast({ title: '导出失败：' + (err.message || err), icon: 'none' });
            });
        },
        exportCsv() {
            uni.showLoading({ title: '正在导出...' });
            backup.exportCsvToFile().then((res) => {
                uni.hideLoading();
                uni.showModal({
                    title: '导出成功',
                    content: '文件：' + res.name + '\n位置：' + res.path,
                    showCancel: false
                });
            }).catch((err) => {
                uni.hideLoading();
                uni.showToast({ title: '导出失败：' + (err.message || err), icon: 'none' });
            });
        },
        openImport() {
            this.showImport = true;
            this.preview = null;
            this.parsed = null;
            this.selectedFile = null;
            this.pasteText = '';
            uni.showLoading({ title: '扫描备份文件...' });
            backup.listFiles().then((files) => {
                uni.hideLoading();
                this.fileList = files;
            }).catch(() => {
                uni.hideLoading();
                this.fileList = [];
            });
        },
        selectFile(file) {
            uni.showLoading({ title: '读取中...' });
            this.selectedFile = file;
            backup.readFile(file).then((text) => {
                uni.hideLoading();
                this.applyParsed(text);
            }).catch((err) => {
                uni.hideLoading();
                uni.showToast({ title: '读取失败：' + (err.message || err), icon: 'none' });
            });
        },
        readPasted() {
            const text = String(this.pasteText || '').trim();
            if (!text) {
                uni.showToast({ title: '请先粘贴备份内容', icon: 'none' });
                return;
            }
            this.applyParsed(text);
        },
        pickFileFromSystem() {
            const self = this;
            uni.showLoading({ title: '打开文件选择器...' });
            backup.pickFile().then((picked) => {
                uni.hideLoading();
                if (!picked) return;
                self.selectedFile = { name: picked.name, size: picked.size };
                self.pasteText = '';
                self.applyParsed(picked.text);
            }).catch((err) => {
                uni.hideLoading();
                uni.showToast({ title: '读取失败：' + (err.message || err), icon: 'none' });
            });
        },
        applyParsed(text) {
            try {
                this.parsed = backup.parseImport(text);
                this.preview = {
                    exportedAt: this.parsed.exportedAt,
                    recordCount: this.parsed.records.length,
                    typeCount: this.parsed.types.length
                };
            } catch (err) {
                this.parsed = null;
                this.preview = null;
                uni.showModal({ title: '导入失败', content: err.message || '文件格式错误', showCancel: false });
            }
        },
        doImport(mode) {
            if (!this.parsed) {
                uni.showToast({ title: '请先选择文件或粘贴内容', icon: 'none' });
                return;
            }
            const self = this;
            const run = () => {
                const result = backup.applyImport(self.parsed, mode);
                self.showImport = false;
                self.parsed = null;
                self.preview = null;
                self.refresh();
                uni.showModal({
                    title: '导入完成',
                    content: '新增 ' + result.added + ' 条，跳过重复 ' + result.skipped + ' 条',
                    showCancel: false
                });
            };
            if (mode === 'overwrite') {
                uni.showModal({
                    title: '确认覆盖',
                    content: '当前数据将被替换（已自动备份，可在「我」页恢复）。确定继续吗？',
                    success: (res) => { if (res.confirm) run(); }
                });
            } else {
                run();
            }
        },
        clearData() {
            uni.showModal({
                title: '确认清空',
                content: '将清空本机的全部账单和类别。清空前会自动备份，可在「我」页恢复。确定继续吗？',
                success: (res) => {
                    if (!res.confirm) return;
                    backup.clearAll();
                    this.refresh();
                    uni.showToast({ title: '已清空', icon: 'success' });
                }
            });
        },
        rollbackData() {
            uni.showModal({
                title: '确认恢复',
                content: '用上一次自动备份的数据替换当前数据，确定继续吗？',
                success: (res) => {
                    if (!res.confirm) return;
                    if (backup.rollback()) {
                        this.refresh();
                        uni.showToast({ title: '已恢复', icon: 'success' });
                    } else {
                        uni.showToast({ title: '没有可用的备份', icon: 'none' });
                    }
                }
            });
        }
    }
};
</script>
<style>
@import './my.css';
</style>
