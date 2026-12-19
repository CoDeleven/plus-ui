<template>
  <el-dialog
    v-model="dialog.visible"
    :title="dialog.title"
    width="50%"
    draggable
    :before-close="cancel"
    center
    :close-on-click-modal="false"
  >
    <el-form v-loading="loading" :model="form" label-width="120px">
      <el-form-item :label="$t('components.submitVerify.messageReminder')">
        <el-checkbox-group v-model="form.messageType">
          <el-checkbox value="1" name="type" disabled>{{ $t('components.submitVerify.inSiteMessage') }}</el-checkbox>
          <el-checkbox value="2" name="type">{{ $t('components.submitVerify.email') }}</el-checkbox>
          <el-checkbox value="3" name="type">{{ $t('components.submitVerify.sms') }}</el-checkbox>
        </el-checkbox-group>
      </el-form-item>
      <el-form-item :label="$t('components.submitVerify.attachment')" v-if="buttonObj.file">
        <fileUpload
          v-model="form.fileId"
          :file-type="['png', 'jpg', 'jpeg', 'doc', 'docx', 'xlsx', 'xls', 'ppt', 'txt', 'pdf']"
          :file-size="20"
        />
      </el-form-item>
      <el-form-item :label="$t('components.submitVerify.cc')" v-if="buttonObj.copy">
        <el-button type="primary" icon="Plus" circle @click="openUserSelectCopy" />
        <el-tag
          v-for="user in selectCopyUserList"
          :key="user.userId"
          closable
          style="margin: 2px"
          @close="handleCopyCloseTag(user)"
        >
          {{ user.nickName }}
        </el-tag>
      </el-form-item>
      <el-form-item
        v-if="buttonObj.pop && nestNodeList && nestNodeList.length > 0"
        :label="$t('components.submitVerify.nextApprover')"
        prop="assigneeMap"
      >
        <div v-for="(item, index) in nestNodeList" :key="index" style="margin-bottom: 5px; width: 500px">
          <span>【{{ item.nodeName }}】：</span>
          <el-input v-if="false" v-model="form.assigneeMap[item.nodeCode]" />
          <el-input :placeholder="$t('components.submitVerify.selectApproverPlaceholder')" readonly v-model="nickName[item.nodeCode]">
            <template v-slot:append>
              <el-button @click="choosePeople(item)" icon="search">{{ $t('components.submitVerify.choose') }}</el-button>
            </template>
          </el-input>
        </div>
      </el-form-item>
      <el-form-item v-if="task.flowStatus === 'waiting'" :label="$t('components.submitVerify.approvalComment')">
        <el-input v-model="form.message" type="textarea" resize="none" />
      </el-form-item>
    </el-form>
    <template #footer>
      <span class="dialog-footer">
        <el-button :disabled="buttonDisabled" type="primary" @click="handleCompleteTask">{{ $t('components.submitVerify.submit') }}</el-button>
        <el-button
          v-if="task.flowStatus === 'waiting' && buttonObj.trust"
          :disabled="buttonDisabled"
          type="primary"
          @click="openDelegateTask"
        >
          {{ $t('components.submitVerify.delegate') }}
        </el-button>
        <el-button
          v-if="task.flowStatus === 'waiting' && buttonObj.transfer"
          :disabled="buttonDisabled"
          type="primary"
          @click="openTransferTask"
        >
          {{ $t('components.submitVerify.transfer') }}
        </el-button>
        <el-button
          v-if="task.flowStatus === 'waiting' && Number(task.nodeRatio) > 0 && buttonObj.addSign"
          :disabled="buttonDisabled"
          type="primary"
          @click="openMultiInstanceUser"
        >
          {{ $t('components.submitVerify.addSign') }}
        </el-button>
        <el-button
          v-if="task.flowStatus === 'waiting' && Number(task.nodeRatio) > 0 && buttonObj.subSign"
          :disabled="buttonDisabled"
          type="primary"
          @click="handleTaskUser"
        >
          {{ $t('components.submitVerify.subSign') }}
        </el-button>
        <el-button
          v-if="task.flowStatus === 'waiting' && buttonObj.termination"
          :disabled="buttonDisabled"
          type="danger"
          @click="handleTerminationTask"
        >
          {{ $t('components.submitVerify.terminate') }}
        </el-button>
        <el-button
          v-if="task.flowStatus === 'waiting' && buttonObj.back"
          :disabled="buttonDisabled"
          type="danger"
          @click="handleBackProcessOpen"
        >
          {{ $t('components.submitVerify.reject') }}
        </el-button>
        <el-button :disabled="buttonDisabled" @click="cancel">{{ $t('components.submitVerify.cancel') }}</el-button>
      </span>
    </template>
    <!-- CC -->
    <UserSelect
      ref="userSelectCopyRef"
      :multiple="true"
      :data="selectCopyUserIds"
      @confirm-call-back="userSelectCopyCallBack"
    ></UserSelect>
    <!-- Transfer -->
    <UserSelect ref="transferTaskRef" :multiple="false" @confirm-call-back="handleTransferTask"></UserSelect>
    <!-- Delegate -->
    <UserSelect ref="delegateTaskRef" :multiple="false" @confirm-call-back="handleDelegateTask"></UserSelect>
    <!-- Add-sign component -->
    <UserSelect ref="multiInstanceUserRef" :multiple="true" @confirm-call-back="addMultiInstanceUser"></UserSelect>
    <!-- Popup user picker -->
    <UserSelect
      ref="porUserRef"
      :data="form.assigneeMap[nodeCode]"
      :multiple="true"
      :userIds="popUserIds"
      @confirm-call-back="handlePopUser"
    ></UserSelect>

    <!-- Reject start -->
    <el-dialog v-model="backVisible" draggable :title="$t('components.submitVerify.reject')" width="40%" :close-on-click-modal="false">
      <el-form v-if="task.flowStatus === 'waiting'" v-loading="backLoading" :model="backForm" label-width="120px">
        <el-form-item :label="$t('components.submitVerify.rejectNode')">
          <el-select v-model="backForm.nodeCode" clearable :placeholder="$t('components.submitVerify.pleaseSelect')" style="width: 300px">
            <el-option
              v-for="item in taskNodeList"
              :key="item.nodeCode"
              :label="item.nodeName"
              :value="item.nodeCode"
            />
          </el-select>
        </el-form-item>
        <el-form-item :label="$t('components.submitVerify.messageReminder')">
          <el-checkbox-group v-model="backForm.messageType">
            <el-checkbox value="1" name="type" disabled>{{ $t('components.submitVerify.inSiteMessage') }}</el-checkbox>
            <el-checkbox value="2" name="type">{{ $t('components.submitVerify.email') }}</el-checkbox>
            <el-checkbox value="3" name="type">{{ $t('components.submitVerify.sms') }}</el-checkbox>
          </el-checkbox-group>
        </el-form-item>
        <el-form-item v-if="task.flowStatus === 'waiting'" :label="$t('components.submitVerify.attachment')">
          <fileUpload
            v-model="backForm.fileId"
            :file-type="['png', 'jpg', 'jpeg', 'doc', 'docx', 'xlsx', 'xls', 'ppt', 'txt', 'pdf']"
            :file-size="20"
          />
        </el-form-item>
        <el-form-item :label="$t('components.submitVerify.approvalComment')">
          <el-input v-model="backForm.message" type="textarea" resize="none" />
        </el-form-item>
      </el-form>
      <template #footer>
        <div class="dialog-footer" style="float: right; padding-bottom: 20px">
          <el-button :disabled="backButtonDisabled" type="primary" @click="handleBackProcess">{{ $t('components.submitVerify.confirm') }}</el-button>
          <el-button :disabled="backButtonDisabled" @click="backVisible = false">{{ $t('components.submitVerify.cancel') }}</el-button>
        </div>
      </template>
    </el-dialog>
    <!-- Reject end -->
    <el-dialog
      v-model="deleteSignatureVisible"
      draggable
      :title="$t('components.submitVerify.reduceSignUsers')"
      width="700px"
      height="400px"
      append-to-body
      :close-on-click-modal="false"
    >
      <div>
        <el-table :data="deleteUserList" border>
          <el-table-column prop="nodeName" :label="$t('components.submitVerify.taskName')" />
          <el-table-column prop="nickName" :label="$t('components.submitVerify.assignee')" />
          <el-table-column :label="$t('components.submitVerify.operation')" align="center" width="160">
            <template #default="scope">
              <el-button type="danger" size="small" icon="Delete" @click="deleteMultiInstanceUser(scope.row)">
                {{ $t('components.submitVerify.delete') }}
              </el-button>
            </template>
          </el-table-column>
        </el-table>
      </div>
    </el-dialog>
  </el-dialog>
</template>

<script setup lang="ts">
import { ElForm } from 'element-plus';
import { ref } from 'vue';
import {
  completeTask,
  backProcess,
  getTask,
  taskOperation,
  terminationTask,
  getBackTaskNode,
  currentTaskAllUser,
  getNextNodeList
} from '@/api/workflow/task';
import { FlowCopyVo, FlowTaskVO, TaskOperationBo } from '@/api/workflow/task/types';
import UserSelect from '@/components/UserSelect/index.vue';
import modal from '@/plugins/modal';
import { useI18n } from 'vue-i18n';

const { t } = useI18n();
const userSelectCopyRef = ref<InstanceType<typeof UserSelect>>();
const transferTaskRef = ref<InstanceType<typeof UserSelect>>();
const delegateTaskRef = ref<InstanceType<typeof UserSelect>>();
const multiInstanceUserRef = ref<InstanceType<typeof UserSelect>>();
const porUserRef = ref<InstanceType<typeof UserSelect>>();

const props = defineProps({
  taskVariables: {
    type: Object as () => Record<string, any>,
    default: () => ({})
  }
});
// mask layer
const loading = ref(true);
// button
const buttonDisabled = ref(true);
// task id
const taskId = ref<string>('');
// CC recipients
const selectCopyUserList = ref<FlowCopyVo[]>([]);
// CC recipient ids
const selectCopyUserIds = ref<string>(undefined);
// custom node variables
const varNodeList = ref<Map<string, string>>(undefined);
// users that can be removed from signing
const deleteUserList = ref<any>([]);
// user ids selectable in the popup
const popUserIds = ref<any>([]);
// whether the reject dialog is shown
const backVisible = ref(false);
const backLoading = ref(true);
const backButtonDisabled = ref(true);
// task nodes that can be rejected to
const taskNodeList = ref([]);
const nickName = ref({});
// node code
const nodeCode = ref<string>('');
const buttonObj = ref<any>({
  pop: false,
  trust: false,
  transfer: false,
  addSign: false,
  subSign: false,
  termination: false,
  back: false
});
// next node list
const nestNodeList = ref([]);
// task
const task = ref<FlowTaskVO>({
  id: undefined,
  createTime: undefined,
  updateTime: undefined,
  tenantId: undefined,
  definitionId: undefined,
  instanceId: undefined,
  flowName: undefined,
  businessId: undefined,
  nodeCode: undefined,
  nodeName: undefined,
  flowCode: undefined,
  flowStatus: undefined,
  formCustom: undefined,
  formPath: undefined,
  nodeType: undefined,
  nodeRatio: undefined,
  applyNode: false,
  buttonList: [],
  copyList: [],
  varList: undefined,
  businessCode: undefined,
  businessTitle: undefined
});
const dialog = reactive<DialogOption>({
  visible: false,
  title: t('components.submitVerify.tip')
});
// reduce-sign dialog
const deleteSignatureVisible = ref(false);
const form = ref<Record<string, any>>({
  taskId: undefined,
  message: undefined,
  assigneeMap: {},
  variables: {},
  messageType: ['1'],
  flowCopyList: []
});
const backForm = ref<Record<string, any>>({
  taskId: undefined,
  nodeCode: undefined,
  message: undefined,
  variables: {},
  messageType: ['1']
});

// open dialog
const openDialog = async (id?: string) => {
  selectCopyUserIds.value = undefined;
  selectCopyUserList.value = [];
  form.value.fileId = undefined;
  taskId.value = id;
  form.value.message = undefined;
  dialog.visible = true;
  loading.value = true;
  buttonDisabled.value = true;
  const response = await getTask(taskId.value);
  task.value = response.data;
  buttonObj.value = {};
  task.value.buttonList?.forEach(e => {
    buttonObj.value[e.code] = e.show;
  });
  selectCopyUserList.value = task.value.copyList;
  selectCopyUserIds.value = task.value.copyList.map(e => e.userId).join(',');
  varNodeList.value = task.value.varList;
  buttonDisabled.value = false;
  try {
    const data = {
      taskId: taskId.value,
      variables: props.taskVariables
    };
    const nextData = await getNextNodeList(data);
    nestNodeList.value = nextData.data;
  } finally {
    loading.value = false;
  }
};

const emits = defineEmits(['submitCallback', 'cancelCallback']);

/** Handle process */
const handleCompleteTask = async () => {
  form.value.taskId = taskId.value;
  form.value.variables = props.taskVariables;
  let verify = false;
  if (buttonObj.value.pop && nestNodeList.value && nestNodeList.value.length > 0) {
    nestNodeList.value.forEach(e => {
      if (
        Object.keys(form.value.assigneeMap).length === 0 ||
        form.value.assigneeMap[e.nodeCode] === '' ||
        form.value.assigneeMap[e.nodeCode] === null ||
        form.value.assigneeMap[e.nodeCode] === undefined
      ) {
        verify = true;
      }
    });
    if (verify) {
      modal.msgWarning(t('components.submitVerify.selectApproverRequired'));
      return false;
    }
  } else {
    form.value.assigneeMap = {};
  }
  if (selectCopyUserList.value && selectCopyUserList.value.length > 0) {
    const flowCopyList = [];
    selectCopyUserList.value.forEach(e => {
      const copyUser = {
        userId: e.userId,
        nickName: e.nickName
      };
      flowCopyList.push(copyUser);
    });
    form.value.flowCopyList = flowCopyList;
  }
  await modal.confirm(t('components.submitVerify.submitConfirm'));
  loading.value = true;
  buttonDisabled.value = true;
  try {
    await completeTask(form.value);
    dialog.visible = false;
    emits('submitCallback');
    modal.msgSuccess(t('components.submitVerify.operationSuccess'));
  } finally {
    loading.value = false;
    buttonDisabled.value = false;
  }
};

/** Open reject dialog */
const handleBackProcessOpen = async () => {
  backForm.value = {};
  backForm.value.messageType = ['1'];
  backVisible.value = true;
  backLoading.value = true;
  backButtonDisabled.value = true;
  const data = await getBackTaskNode(task.value.id, task.value.nodeCode);
  taskNodeList.value = data.data;
  backLoading.value = false;
  backButtonDisabled.value = false;
  backForm.value.nodeCode = taskNodeList.value[0].nodeCode;
};
/** Reject process */
const handleBackProcess = async () => {
  backForm.value.taskId = taskId.value;
  await modal.confirm(t('components.submitVerify.rejectConfirm'));
  loading.value = true;
  backLoading.value = true;
  backButtonDisabled.value = true;
  await backProcess(backForm.value).finally(() => {
    loading.value = false;
    buttonDisabled.value = false;
  });
  dialog.visible = false;
  backLoading.value = false;
  backButtonDisabled.value = false;
  emits('submitCallback');
  modal.msgSuccess(t('components.submitVerify.operationSuccess'));
};
// cancel
const cancel = async () => {
  dialog.visible = false;
  buttonDisabled.value = false;
  nickName.value = {};
  form.value.assigneeMap = {};
  emits('cancelCallback');
};
// open CC user selection
const openUserSelectCopy = () => {
  userSelectCopyRef.value.open();
};
// confirm CC user selection
const userSelectCopyCallBack = (data: FlowCopyVo[]) => {
  if (data && data.length > 0) {
    selectCopyUserList.value = data;
    selectCopyUserIds.value = selectCopyUserList.value.map(item => item.userId).join(',');
  }
};
// remove a CC recipient
const handleCopyCloseTag = (user: FlowCopyVo) => {
  const userId = user.userId;
  // remove the user via findIndex/splice
  const index = selectCopyUserList.value.findIndex(item => item.userId === userId);
  selectCopyUserList.value.splice(index, 1);
  selectCopyUserIds.value = selectCopyUserList.value.map(item => item.userId).join(',');
};
// add sign
const openMultiInstanceUser = async () => {
  multiInstanceUserRef.value.open();
};
// add sign
const addMultiInstanceUser = async data => {
  if (data && data.length > 0) {
    const taskOperationBo = reactive<TaskOperationBo>({
      userIds: data.map(e => e.userId),
      taskId: taskId.value,
      message: form.value.message,
      messageType: ['1']
    });
    await modal.confirm(t('components.submitVerify.submitConfirm'));
    loading.value = true;
    buttonDisabled.value = true;
    await taskOperation(taskOperationBo, 'addSignature').finally(() => {
      loading.value = false;
      buttonDisabled.value = false;
    });
    dialog.visible = false;
    emits('submitCallback');
    modal.msgSuccess(t('components.submitVerify.operationSuccess'));
  } else {
    modal.msgWarning(t('components.submitVerify.selectUserRequired'));
  }
};
// reduce sign
const deleteMultiInstanceUser = async row => {
  await modal.confirm(t('components.submitVerify.submitConfirm'));
  loading.value = true;
  buttonDisabled.value = true;
  const taskOperationBo = reactive<TaskOperationBo>({
    userIds: [row.userId],
    taskId: taskId.value,
    message: form.value.message,
    messageType: ['1']
  });
  await taskOperation(taskOperationBo, 'reductionSignature').finally(() => {
    loading.value = false;
    buttonDisabled.value = false;
  });
  dialog.visible = false;
  emits('submitCallback');
  modal.msgSuccess(t('components.submitVerify.operationSuccess'));
};
// open transfer
const openTransferTask = () => {
  transferTaskRef.value.open();
};
// transfer
const handleTransferTask = async data => {
  if (data && data.length > 0) {
    const taskOperationBo = reactive<TaskOperationBo>({
      userId: data[0].userId,
      taskId: taskId.value,
      message: form.value.message,
      messageType: ['1']
    });
    await modal.confirm(t('components.submitVerify.submitConfirm'));
    loading.value = true;
    buttonDisabled.value = true;
    await taskOperation(taskOperationBo, 'transferTask').finally(() => {
      loading.value = false;
      buttonDisabled.value = false;
    });
    dialog.visible = false;
    emits('submitCallback');
    modal.msgSuccess(t('components.submitVerify.operationSuccess'));
  } else {
    modal.msgWarning(t('components.submitVerify.selectUserRequired'));
  }
};

// open delegate
const openDelegateTask = () => {
  delegateTaskRef.value.open();
};
// delegate
const handleDelegateTask = async data => {
  if (data && data.length > 0) {
    const taskOperationBo = reactive<TaskOperationBo>({
      userId: data[0].userId,
      taskId: taskId.value,
      message: form.value.message,
      messageType: ['1']
    });
    await modal.confirm(t('components.submitVerify.submitConfirm'));
    loading.value = true;
    buttonDisabled.value = true;
    await taskOperation(taskOperationBo, 'delegateTask').finally(() => {
      loading.value = false;
      buttonDisabled.value = false;
    });
    dialog.visible = false;
    emits('submitCallback');
    modal.msgSuccess(t('components.submitVerify.operationSuccess'));
  } else {
    modal.msgWarning(t('components.submitVerify.selectUserRequired'));
  }
};
// terminate task
const handleTerminationTask = async () => {
  const params = {
    taskId: taskId.value,
    comment: form.value.message
  };
  await modal.confirm(t('components.submitVerify.terminateConfirm'));
  loading.value = true;
  buttonDisabled.value = true;
  await terminationTask(params).finally(() => {
    loading.value = false;
    buttonDisabled.value = false;
  });
  dialog.visible = false;
  emits('submitCallback');
  modal.msgSuccess(t('components.submitVerify.operationSuccess'));
};
const handleTaskUser = async () => {
  const data = await currentTaskAllUser(taskId.value);
  deleteUserList.value = data.data;
  if (deleteUserList.value && deleteUserList.value.length > 0) {
    deleteUserList.value.forEach(e => {
      e.nodeName = task.value.nodeName;
    });
  }
  deleteSignatureVisible.value = true;
};
// choose people
const choosePeople = async data => {
  if (!data.permissionFlag) {
    modal.msgError(t('components.submitVerify.noSelectableUsers'));
  }
  popUserIds.value = data.permissionFlag;
  nodeCode.value = data.nodeCode;
  porUserRef.value.open();
};
// confirm selection
const handlePopUser = async userList => {
  const userIds = userList.map(item => {
    return item.userId;
  });
  const nickNames = userList.map(item => {
    return item.nickName;
  });
  form.value.assigneeMap[nodeCode.value] = userIds.join(',');
  nickName.value[nodeCode.value] = nickNames.join(',');
};

/**
 * Expose child component methods
 */
defineExpose({
  openDialog
});
</script>
