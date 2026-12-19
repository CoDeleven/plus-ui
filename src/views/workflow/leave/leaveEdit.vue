<template>
  <div class="p-2">
    <el-card shadow="never">
      <!-- mode is used to start the process directly from the backend; see the specific backend code for different implementations -->
      <!-- By default the process is started from the frontend. Starting from the frontend offers more variety, e.g. selecting approvers, CC recipients, uploading attachments, etc. Starting from the backend requires the user to write code to pass these parameters -->
      <approvalButton
        @submitForm="submitForm"
        @approvalVerifyOpen="approvalVerifyOpen"
        @handleApprovalRecord="handleApprovalRecord"
        :buttonLoading="buttonLoading"
        :id="form.id"
        :status="form.status"
        :pageType="routeParams.type"
        :mode="false"
      />
    </el-card>
    <el-card shadow="never" style="height: 78vh; overflow-y: auto">
      <el-form
        ref="leaveFormRef"
        v-loading="loading"
        :disabled="routeParams.type === 'view'"
        :model="form"
        :rules="rules"
        label-width="80px"
      >
        <el-form-item :label="$t('workflow.leave.processDefinition')" v-if="routeParams.type === 'add'">
          <el-select v-model="flowCode" :placeholder="$t('workflow.leave.selectProcessDefinition')" style="width: 100%">
            <el-option v-for="item in flowCodeOptions" :key="item.value" :label="item.label" :value="item.value" />
          </el-select>
        </el-form-item>
        <el-form-item :label="$t('workflow.leave.leaveType')" prop="leaveType">
          <el-select v-model="form.leaveType" :placeholder="$t('workflow.leave.selectLeaveType')" style="width: 100%">
            <el-option v-for="item in options" :key="item.value" :label="item.label" :value="item.value" />
          </el-select>
        </el-form-item>
        <el-form-item :label="$t('workflow.leave.leaveTime')" required>
          <el-date-picker
            v-model="leaveTime"
            value-format="YYYY-MM-DD HH:mm:ss"
            type="daterange"
            range-separator="To"
            :start-placeholder="$t('workflow.leave.startTime')"
            :end-placeholder="$t('workflow.leave.endTime')"
            :default-time="[new Date(2000, 1, 1, 0, 0, 0), new Date(2000, 1, 1, 23, 59, 59)]"
            @change="changeLeaveTime()"
          />
        </el-form-item>
        <el-form-item :label="$t('workflow.leave.leaveDays')" prop="leaveDays">
          <el-input v-model="form.leaveDays" disabled type="number" :placeholder="$t('workflow.leave.leaveDaysPlaceholder')" />
        </el-form-item>
        <el-form-item :label="$t('workflow.leave.leaveReason')" prop="remark">
          <el-input v-model="form.remark" type="textarea" :rows="3" :placeholder="$t('workflow.leave.leaveReasonPlaceholder')" />
        </el-form-item>
      </el-form>
    </el-card>
    <!-- Submit component -->
    <submitVerify ref="submitVerifyRef" :task-variables="taskVariables" @submit-callback="submitCallback" />
    <!-- Approval record -->
    <approvalRecord ref="approvalRecordRef" />
  </div>
</template>

<script setup name="Leave" lang="ts">
import { useRoute } from 'vue-router';
import { addLeave, getLeave, submitAndFlowStart, updateLeave } from '@/api/workflow/leave';
import { LeaveForm, LeaveQuery, LeaveVO } from '@/api/workflow/leave/types';
import { startWorkFlow } from '@/api/workflow/task';
import { StartProcessBo } from '@/api/workflow/workflowCommon/types';
import ApprovalButton from '@/components/Process/approvalButton.vue';
import ApprovalRecord from '@/components/Process/approvalRecord.vue';
import SubmitVerify from '@/components/Process/submitVerify.vue';
import modal from '@/plugins/modal';
import tab from '@/plugins/tab';
import router from '@/router';
import { useI18n } from 'vue-i18n';

const { t } = useI18n();
const route = useRoute();

const buttonLoading = ref(false);
const loading = ref(true);
const leaveTime = ref<Array<string>>([]);
// route parameters
const routeParams = ref<Record<string, any>>({});
const options = [
  {
    value: '1',
    label: t('workflow.leave.leaveTypeCasual')
  },
  {
    value: '2',
    label: t('workflow.leave.leaveTypeCompensatory')
  },
  {
    value: '3',
    label: t('workflow.leave.leaveTypeSick')
  },
  {
    value: '4',
    label: t('workflow.leave.leaveTypeMarriage')
  }
];
const flowCodeOptions = [
  {
    value: 'leave1',
    label: t('workflow.leave.flowNormal')
  },
  {
    value: 'leave2',
    label: t('workflow.leave.flowExclusiveGateway')
  },
  {
    value: 'leave3',
    label: t('workflow.leave.flowParallelGateway')
  },
  {
    value: 'leave4',
    label: t('workflow.leave.flowCountersign')
  },
  {
    value: 'leave5',
    label: t('workflow.leave.flowParallelCountersignGateway')
  },
  {
    value: 'leave6',
    label: t('workflow.leave.flowExclusiveParallelCountersign')
  }
];
// custom processes may skip selection and just set flowCode directly, e.g. 'leave1'
const flowCode = ref<string>('leave1');

// submit component
const submitVerifyRef = ref<InstanceType<typeof SubmitVerify>>();
// approval record component
const approvalRecordRef = ref<InstanceType<typeof ApprovalRecord>>();

const leaveFormRef = ref<ElFormInstance>();

const submitFormData = ref<StartProcessBo>({
  businessId: '',
  flowCode: '',
  variables: {},
  bizExt: {}
});
const taskVariables = ref<Record<string, any>>({});
const bizExt = ref<Record<string, any>>({});

const initFormData: LeaveForm = {
  id: undefined,
  leaveType: undefined,
  startDate: undefined,
  endDate: undefined,
  leaveDays: undefined,
  remark: undefined,
  status: undefined
};
const data = reactive<PageData<LeaveForm, LeaveQuery>>({
  form: { ...initFormData },
  queryParams: {
    pageNum: 1,
    pageSize: 10,
    startLeaveDays: undefined,
    endLeaveDays: undefined
  },
  rules: {
    id: [{ required: true, message: t('workflow.leave.primaryKeyRequired'), trigger: 'blur' }],
    leaveType: [{ required: true, message: t('workflow.leave.leaveTypeRequired'), trigger: 'blur' }],
    leaveTime: [{ required: true, message: t('workflow.leave.leaveTimeRequired'), trigger: 'blur' }],
    leaveDays: [{ required: true, message: t('workflow.leave.leaveDaysRequired'), trigger: 'blur' }]
  }
});

const { form, rules } = toRefs(data);

/** Reset the form */
const reset = () => {
  form.value = { ...initFormData };
  leaveTime.value = [];
  leaveFormRef.value?.resetFields();
};

const changeLeaveTime = () => {
  const startDate = new Date(leaveTime.value[0]).getTime();
  const endDate = new Date(leaveTime.value[1]).getTime();
  const diffInMilliseconds = endDate - startDate;
  form.value.leaveDays = Math.floor(diffInMilliseconds / (1000 * 60 * 60 * 24)) + 1;
};
/** Fetch details */
const getInfo = () => {
  loading.value = true;
  buttonLoading.value = false;
  nextTick(async () => {
    const res = await getLeave(routeParams.value.id);
    Object.assign(form.value, res.data);
    leaveTime.value = [];
    leaveTime.value.push(form.value.startDate);
    leaveTime.value.push(form.value.endDate);
    loading.value = false;
    buttonLoading.value = false;
  });
};

/** Submit button */
const submitForm = (status: string, mode: boolean) => {
  if (leaveTime.value.length === 0) {
    modal.msgError(t('workflow.leave.leaveTimeEmpty'));
    return;
  }
  try {
    leaveFormRef.value?.validate(async (valid: boolean) => {
      form.value.startDate = leaveTime.value[0];
      form.value.endDate = leaveTime.value[1];
      if (valid) {
        buttonLoading.value = true;
        // when starting from the backend and not in draft status, start the process directly
        if (mode && status != 'draft') {
          const res = await submitAndFlowStart(form.value).finally(() => (buttonLoading.value = false));
          form.value = res.data;
          buttonLoading.value = false;
          modal.msgSuccess(t('workflow.leave.operationSuccess'));
          tab.closePage(route);
          router.go(-1);
        } else {
          let res;
          if (form.value.id) {
            res = await updateLeave(form.value).finally(() => (buttonLoading.value = false));
          } else {
            res = await addLeave(form.value).finally(() => (buttonLoading.value = false));
          }
          form.value = res.data;
          if (status === 'draft') {
            buttonLoading.value = false;
            modal.msgSuccess(t('workflow.leave.draftSaveSuccess'));
            tab.closePage(route);
            router.go(-1);
          } else {
            await handleStartWorkFlow(res.data);
          }
        }
      }
    });
  } finally {
    buttonLoading.value = false;
  }
};

// submit application
const handleStartWorkFlow = async (data: LeaveForm) => {
  try {
    submitFormData.value.flowCode = flowCode.value;
    submitFormData.value.businessId = data.id;
    // process variables
    taskVariables.value = {
      // process variables used by leave2/6
      leaveDays: data.leaveDays,
      // process variables used by leave4/5
      userList: ['1', '3', '4']
    };
    // process instance business extension fields
    bizExt.value = {
      businessTitle: t('workflow.leave.leaveApplication'),
      businessCode: data.applyCode
    };
    submitFormData.value.variables = taskVariables.value;
    submitFormData.value.bizExt = bizExt.value;
    const resp = await startWorkFlow(submitFormData.value);
    if (submitVerifyRef.value) {
      buttonLoading.value = false;
      submitVerifyRef.value.openDialog(resp.data.taskId);
    }
  } finally {
    buttonLoading.value = false;
  }
};
// approval record
const handleApprovalRecord = () => {
  approvalRecordRef.value.init(form.value.id);
};
// submit callback
const submitCallback = async () => {
  await tab.closePage(route);
  router.go(-1);
};
// approval
const approvalVerifyOpen = async () => {
  submitVerifyRef.value.openDialog(routeParams.value.taskId);
};

onMounted(() => {
  nextTick(async () => {
    routeParams.value = route.query;
    reset();
    loading.value = false;
    if (
      routeParams.value.type === 'update' ||
      routeParams.value.type === 'view' ||
      routeParams.value.type === 'approval'
    ) {
      getInfo();
    }
  });
});
</script>
