<template>
  <el-form ref="pwdRef" :model="user" :rules="rules" label-width="80px" class="profile-form">
    <el-form-item :label="$t('system.profile.oldPassword')" prop="oldPassword">
      <el-input v-model="user.oldPassword" :placeholder="$t('system.profile.oldPasswordPlaceholder')" type="password" show-password />
    </el-form-item>
    <el-form-item :label="$t('system.profile.newPassword')" prop="newPassword">
      <el-input v-model="user.newPassword" :placeholder="$t('system.profile.newPasswordPlaceholder')" type="password" show-password />
    </el-form-item>
    <el-form-item :label="$t('system.profile.confirmPassword')" prop="confirmPassword">
      <el-input v-model="user.confirmPassword" :placeholder="$t('system.profile.confirmPasswordPlaceholder')" type="password" show-password />
    </el-form-item>
    <el-form-item class="profile-form__actions">
      <el-button type="primary" @click="submit">{{ $t('system.profile.save') }}</el-button>
      <el-button @click="close">{{ $t('system.profile.close') }}</el-button>
    </el-form-item>
  </el-form>
</template>

<script setup lang="ts">
import type { ResetPwdForm } from '@/api/system/user/types';
import { updateUserPwd } from '@/api/system/user';
import modal from '@/plugins/modal';
import tab from '@/plugins/tab';
import { useI18n } from 'vue-i18n';

const { t } = useI18n();
const pwdRef = ref<ElFormInstance>();
const user = ref<ResetPwdForm>({
  oldPassword: '',
  newPassword: '',
  confirmPassword: ''
});

const equalToPassword = (rule: any, value: string, callback: any) => {
  if (user.value.newPassword !== value) {
    callback(new Error(t('system.profile.passwordMismatch')));
  } else {
    callback();
  }
};
const rules = ref({
  oldPassword: [{ required: true, message: t('system.profile.oldPasswordRequired'), trigger: 'blur' }],
  newPassword: [
    { required: true, message: t('system.profile.newPasswordRequired'), trigger: 'blur' },
    {
      min: 6,
      max: 20,
      message: t('system.profile.passwordLength'),
      trigger: 'blur'
    },
    {
      pattern: /^[^<>"'|\\]+$/,
      message: t('system.profile.passwordIllegalChars'),
      trigger: 'blur'
    }
  ],
  confirmPassword: [
    { required: true, message: t('system.profile.confirmPasswordRequired'), trigger: 'blur' },
    {
      required: true,
      validator: equalToPassword,
      trigger: 'blur'
    }
  ]
});

/** Submit button */
const submit = () => {
  pwdRef.value?.validate(async (valid: boolean) => {
    if (valid) {
      await updateUserPwd(user.value.oldPassword, user.value.newPassword);
      modal.msgSuccess(t('system.profile.updateSuccess'));
    }
  });
};
/** Close button */
const close = () => {
  tab.closePage();
};
</script>

<style lang="scss" scoped>
.profile-form {
  max-width: 520px;
}

.profile-form :deep(.el-input__wrapper) {
  border-radius: 12px;
}

.profile-form :deep(.el-button) {
  border-radius: 10px;
}

.profile-form__actions :deep(.el-form-item__content) {
  display: flex;
  gap: 8px;
}
</style>
