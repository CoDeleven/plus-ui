<template>
  <div class="user-info-head" @click="editCropper()">
    <img :src="options.img" :title="$t('system.profile.clickToUploadAvatar')" class="img-circle img-lg" />
    <el-dialog v-model="open" :title="title" width="800px" append-to-body @opened="modalOpened" @close="closeDialog">
      <el-row>
        <el-col :xs="24" :md="12" :style="{ height: '350px' }">
          <vue-cropper
            v-if="visible"
            ref="cropper"
            :img="options.img"
            :info="true"
            :auto-crop="options.autoCrop"
            :auto-crop-width="options.autoCropWidth"
            :auto-crop-height="options.autoCropHeight"
            :fixed-box="options.fixedBox"
            :output-type="options.outputType"
            @real-time="realTime"
          />
        </el-col>
        <el-col :xs="24" :md="12" :style="{ height: '350px' }">
          <div class="avatar-upload-preview">
            <img :src="options.previews.url" :style="options.previews.img" />
          </div>
        </el-col>
      </el-row>
      <br />
      <el-row>
        <el-col :lg="2" :md="2">
          <el-upload action="#" :http-request="requestUpload" :show-file-list="false" :before-upload="beforeUpload">
            <el-button>
              {{ $t('system.profile.select') }}
              <el-icon class="el-icon--right">
                <Upload />
              </el-icon>
            </el-button>
          </el-upload>
        </el-col>
        <el-col :lg="{ span: 1, offset: 2 }" :md="2">
          <el-button icon="Plus" @click="changeScale(1)"></el-button>
        </el-col>
        <el-col :lg="{ span: 1, offset: 1 }" :md="2">
          <el-button icon="Minus" @click="changeScale(-1)"></el-button>
        </el-col>
        <el-col :lg="{ span: 1, offset: 1 }" :md="2">
          <el-button icon="RefreshLeft" @click="rotateLeft()"></el-button>
        </el-col>
        <el-col :lg="{ span: 1, offset: 1 }" :md="2">
          <el-button icon="RefreshRight" @click="rotateRight()"></el-button>
        </el-col>
        <el-col :lg="{ span: 2, offset: 6 }" :md="2">
          <el-button type="primary" @click="uploadImg()">{{ $t('system.profile.submit') }}</el-button>
        </el-col>
      </el-row>
    </el-dialog>
  </div>
</template>

<script setup lang="ts">
import 'vue-cropper/dist/index.css';
import { UploadRawFile } from 'element-plus';
import { VueCropper } from 'vue-cropper';
import { uploadOss } from '@/api/system/oss';
import { updateUserProfile } from '@/api/system/user';
import modal from '@/plugins/modal';
import { useUserStore } from '@/store/modules/user';
import { useI18n } from 'vue-i18n';

interface Options {
  img: string | any; // cropped image URL
  autoCrop: boolean; // whether to generate a crop box by default
  autoCropWidth: number; // default crop box width
  autoCropHeight: number; // default crop box height
  fixedBox: boolean; // fix the crop box size, not resizable
  fileName: string;
  previews: any; // preview data
  outputType: string;
  visible: boolean;
}

const { t } = useI18n();
const userStore = useUserStore();

const open = ref(false);
const visible = ref(false);
const title = ref(t('system.profile.changeAvatar'));

const cropper = ref<any>({});
// image crop data
const options = reactive<Options>({
  img: userStore.avatar,
  autoCrop: true,
  autoCropWidth: 200,
  autoCropHeight: 200,
  fixedBox: true,
  outputType: 'png',
  fileName: '',
  previews: {},
  visible: false
});

/** Edit avatar */
const editCropper = () => {
  open.value = true;
};
/** Callback when the dialog has opened */
const modalOpened = () => {
  visible.value = true;
};
/** Override the default upload behavior */
const requestUpload = (): any => {};
/** Rotate left */
const rotateLeft = () => {
  cropper.value.rotateLeft();
};
/** Rotate right */
const rotateRight = () => {
  cropper.value.rotateRight();
};
/** Zoom image */
const changeScale = (num: number) => {
  num = num || 1;
  cropper.value.changeScale(num);
};
/** Pre-upload validation */
const beforeUpload = (file: UploadRawFile): any => {
  if (file.type.indexOf('image/') == -1) {
    modal.msgError(t('system.profile.imageFormatError'));
  } else {
    const reader = new FileReader();
    reader.readAsDataURL(file);
    reader.onload = () => {
      options.img = reader.result;
      options.fileName = file.name;
    };
  }
};
/** Upload image */
const uploadImg = async () => {
  cropper.value.getCropBlob(async (data: any) => {
    const formData = new FormData();
    formData.append('file', data, options.fileName || 'avatar.png');
    const res = await uploadOss(formData);
    await updateUserProfile({ avatar: res.data.ossId });
    open.value = false;
    options.img = res.data.url;
    userStore.setAvatar(options.img);
    modal.msgSuccess(t('system.profile.updateSuccess'));
    visible.value = false;
  });
};
/** Live preview */
const realTime = (data: any) => {
  options.previews = data;
};
/** Close the dialog */
const closeDialog = () => {
  options.img = userStore.avatar;
  options.visible = false;
};
</script>

<style lang="scss" scoped>
.img-lg {
  width: 120px;
  height: 120px;
}

.user-info-head {
  position: relative;
  display: inline-block;
  width: 120px;
  height: 120px;
  cursor: pointer;
}

.user-info-head :deep(.img-circle) {
  width: 120px;
  height: 120px;
  object-fit: cover;
  border-radius: 50%;
  border: 4px solid var(--app-surface-border);
  box-shadow: var(--app-shadow-sm);
}

.user-info-head:hover:after {
  content: '+';
  position: absolute;
  left: 0;
  right: 0;
  top: 0;
  bottom: 0;
  color: #eee;
  background: rgba(0, 0, 0, 0.5);
  font-size: 24px;
  font-style: normal;
  -webkit-font-smoothing: antialiased;
  -moz-osx-font-smoothing: grayscale;
  cursor: pointer;
  line-height: 110px;
  border-radius: 50%;
}

.avatar-upload-preview {
  position: absolute;
  top: 50%;
  transform: translate(50%, -50%);
  width: 200px;
  height: 200px;
  border-radius: 50%;
  box-shadow: var(--app-shadow-md);
  overflow: hidden;
}
</style>
