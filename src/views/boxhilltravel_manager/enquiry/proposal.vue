<template>
  <div class="p-2 page-shell tm-editor-page">
    <el-alert v-if="mockOn" type="warning" show-icon :closable="false" class="mb-2" :title="bt('tmMockBanner')" />

    <!-- Top bar -->
    <el-card shadow="never" class="tm-topbar">
      <div class="tm-topbar-row">
        <el-button link icon="Back" @click="backToEnquiries">{{ bt('tmBackToEnquiries') }}</el-button>
        <div class="tm-topbar-title">
          <h2>{{ proposal?.title || bt('tmProposalEditor') }}</h2>
          <p class="bht-cell-sub">
            <template v-if="enquiry">{{ bt('tmForCustomer', { name: enquiry.fullName || '-' }) }}</template>
            <template v-if="proposal"> · {{ proposal.proposalNo }}</template>
          </p>
        </div>
        <div class="tm-topbar-actions">
          <el-select v-if="proposals.length > 1" :model-value="proposal?.id" style="width: 260px" @change="(id: string | number) => selectProposal(id)">
            <el-option v-for="p in proposals" :key="p.id" :label="`${p.proposalNo} · ${p.title}`" :value="p.id" />
          </el-select>
          <el-button v-if="canAdd && enquiry" type="primary" plain icon="Plus" @click="openCreate">{{ bt('tmNewProposal') }}</el-button>
        </div>
      </div>
    </el-card>

    <!-- What the customer asked for, so the quote can be built from it without going back to the enquiry -->
    <el-collapse v-if="enquiry?.message" v-model="requestOpen" class="tm-request mb-2" data-testid="proposal-customer-request">
      <el-collapse-item name="request" :title="bt('tmCustomerRequest')">
        <dl class="tm-request-grid">
          <template v-for="item in requestFields" :key="item.label">
            <dt>{{ item.label }}</dt>
            <dd>{{ item.value }}</dd>
          </template>
        </dl>
        <div class="tm-request-message">{{ enquiry.message }}</div>
      </el-collapse-item>
    </el-collapse>

    <div v-loading="loading" class="tm-body">
      <el-empty v-if="!loading && !proposal" :description="route.query.enquiryId ? bt('tmNoProposalsYet') : bt('tmOpenFromEnquiry')" class="tm-empty">
        <el-button v-if="canAdd && enquiry" type="primary" @click="openCreate">{{ bt('tmNewProposal') }}</el-button>
        <el-button v-else-if="!route.query.enquiryId" type="primary" @click="backToEnquiries">{{ bt('tmBackToEnquiries') }}</el-button>
      </el-empty>

      <div v-if="proposal && version" class="tm-layout">
        <!-- Main column -->
        <div class="tm-main">
          <el-alert v-if="!editable" type="info" show-icon :closable="false" class="mb-3" :title="readOnlyReason" />
          <el-alert v-if="dropped.length" type="warning" show-icon :closable="false" class="mb-3" :title="bt('tmQDroppedTitle')" :description="bt('tmQDroppedText', { sections: droppedNames })" />
          <el-alert v-if="version.changeRequest" type="warning" show-icon :closable="false" class="mb-3" :title="bt('tmCustomerAskedChanges', { date: parseTime(version.changeRequestTime, '{y}-{m}-{d} {h}:{i}') || '' })">
            <template #default>
              <p class="tm-change-text">{{ version.changeRequest }}</p>
            </template>
          </el-alert>

          <!-- Trip -->
          <el-card shadow="never" class="tm-card">
            <template #header><span class="tm-card-title">{{ bt('tmTripSection') }}</span></template>
            <el-form ref="headerFormRef" :model="form" :rules="headerRules" label-position="top" :disabled="!editable">
              <div class="tm-grid tm-grid--4">
                <el-form-item :label="bt('tmTitle')" class="tm-span-2">
                  <el-input :model-value="proposal.title" disabled />
                  <span class="bht-cell-sub">{{ bt('tmTitleFixed') }}</span>
                </el-form-item>
                <el-form-item :label="bt('tmQHeadline')" prop="headline" class="tm-span-2">
                  <el-input v-model="form.headline" :maxlength="QUOTE_LIMITS.headline" show-word-limit :placeholder="bt('tmQHeadlinePlaceholder')" />
                  <span class="bht-cell-sub">
                    {{ bt('tmQHeadlineHint') }}
                    <el-tag v-if="dropped.includes('headline')" type="warning" size="small" disable-transitions>{{ bt('tmQNotStored') }}</el-tag>
                  </span>
                </el-form-item>
                <el-form-item :label="bt('tmBasedOnTour')" class="tm-span-3">
                  <el-select
                    v-model="form.basedOnTourId"
                    filterable
                    remote
                    clearable
                    :remote-method="searchTours"
                    :loading="tourSearching"
                    :placeholder="bt('tmBasedOnTourPlaceholder')"
                    style="width: 100%"
                  >
                    <el-option v-for="tour in tourOptions" :key="tour.id" :label="tour.label" :value="tour.id" />
                  </el-select>
                </el-form-item>
                <el-form-item label=" ">
                  <el-button v-if="editable" icon="CopyDocument" @click="openCopy">{{ bt('tmCopyDaysFromTour') }}</el-button>
                </el-form-item>
                <el-form-item :label="bt('tmStartDate')" prop="startDate">
                  <el-date-picker v-model="form.startDate" type="date" value-format="YYYY-MM-DD" :placeholder="bt('tmPickDate')" style="width: 100%" />
                </el-form-item>
                <el-form-item :label="bt('tmEndDate')">
                  <el-input :model-value="trip.endDate ? formatDay(trip.endDate) : '-'" disabled />
                </el-form-item>
                <el-form-item :label="bt('tmNights')">
                  <el-input :model-value="trip.nights ?? '-'" disabled />
                </el-form-item>
                <el-form-item :label="bt('tmHotelLevel')" prop="hotelLevel">
                  <el-select v-model="form.hotelLevel" :placeholder="bt('tmChooseHotelLevel')" style="width: 100%">
                    <el-option v-for="level in HOTEL_LEVELS" :key="level" :label="hotelLevelLabel(level)" :value="level" />
                  </el-select>
                </el-form-item>
                <el-form-item :label="bt('tmAdults')" prop="adults">
                  <el-input-number v-model="form.adults" :min="1" :max="50" controls-position="right" style="width: 100%" />
                </el-form-item>
                <el-form-item :label="bt('tmChildren')">
                  <el-input-number v-model="form.children" :min="0" :max="20" controls-position="right" style="width: 100%" />
                </el-form-item>
                <el-form-item :label="bt('tmRoomArrangement')" class="tm-span-2">
                  <el-input v-model="form.roomArrangement" maxlength="200" :placeholder="bt('tmRoomArrangementPlaceholder')" />
                </el-form-item>
                <el-form-item :label="bt('tmHotelNotes')" class="tm-span-4">
                  <el-input v-model="form.hotelNotes" type="textarea" :autosize="{ minRows: 2, maxRows: 5 }" maxlength="500" show-word-limit :placeholder="bt('tmHotelNotesPlaceholder')" />
                </el-form-item>
                <el-form-item :label="bt('tmIntroText')" class="tm-span-4">
                  <el-input v-model="form.introText" type="textarea" :autosize="{ minRows: 3, maxRows: 10 }" :placeholder="bt('tmIntroPlaceholder')" />
                </el-form-item>
              </div>
            </el-form>
          </el-card>

          <!-- Days -->
          <el-card shadow="never" class="tm-card">
            <template #header><span class="tm-card-title">{{ bt('tmDaysSection') }}</span></template>
            <proposal-days ref="daysRef" v-model="days" :disabled="!editable" />
          </el-card>

          <!-- Quote page: letter, advisor, unique experiences, optional extras (holidays#240) -->
          <quote-page-sections v-model="quote" :disabled="!editable" :staff-options="staffOptions" :day-count="days.length" :dropped="dropped" />

          <!-- Included / excluded -->
          <el-card shadow="never" class="tm-card">
            <template #header><span class="tm-card-title">{{ bt('tmIncludedSection') }}</span></template>
            <div class="tm-grid tm-grid--2">
              <div>
                <h4 class="tm-subtitle">{{ bt('tmInclusions') }}</h4>
                <editable-list v-model="form.inclusions" :disabled="!editable" :add-text="bt('tmAddItem')" :empty-text="bt('tmNoItems')" :placeholder="bt('tmInclusionPlaceholder')" />
              </div>
              <div>
                <h4 class="tm-subtitle">{{ bt('tmExclusions') }}</h4>
                <editable-list v-model="form.exclusions" :disabled="!editable" :add-text="bt('tmAddItem')" :empty-text="bt('tmNoItems')" :placeholder="bt('tmExclusionPlaceholder')" />
              </div>
            </div>
          </el-card>

          <!-- Price -->
          <el-card shadow="never" class="tm-card">
            <template #header><span class="tm-card-title">{{ bt('tmPriceSection') }}</span></template>
            <el-form :model="form" :rules="headerRules" label-position="top" :disabled="!editable">
              <div class="tm-grid tm-grid--4">
                <el-form-item :label="bt('tmCurrency')">
                  <el-input model-value="USD" disabled />
                  <span class="bht-cell-sub">{{ bt('tmCurrencyUsdOnly') }}</span>
                </el-form-item>
                <el-form-item :label="bt('tmTotalPrice')" prop="totalPrice">
                  <el-input-number v-model="form.totalPrice" :min="0" :precision="2" :step="100" :controls="false" style="width: 100%" />
                </el-form-item>
                <el-form-item :label="bt('tmPerPerson')">
                  <el-input :model-value="pricePerPerson ? formatMoney(pricePerPerson, form.currency) : '-'" disabled />
                </el-form-item>
                <el-form-item :label="bt('tmValidityDays')">
                  <el-input-number v-model="form.validDays" :min="1" :max="90" controls-position="right" style="width: 100%" />
                </el-form-item>
              </div>
            </el-form>

            <div class="tm-deposit">
              <div>
                <span class="tm-deposit-label">{{ deposit.depositAllowed ? bt('tmDepositNow') : bt('tmFullNow') }}</span>
                <strong>{{ formatMoney(deposit.dueNow, form.currency) }}</strong>
                <span class="bht-cell-sub">{{ depositExplanation }}</span>
              </div>
              <div v-if="deposit.depositAllowed">
                <span class="tm-deposit-label">{{ bt('tmBalance') }}</span>
                <strong>{{ formatMoney(deposit.balance, form.currency) }}</strong>
                <span class="bht-cell-sub">{{ bt('tmBalanceDue', { date: deposit.balanceDueDate }) }}</span>
              </div>
              <div>
                <span class="tm-deposit-label">{{ bt('tmCancellationPolicy') }}</span>
                <strong>{{ bt('tmPolicyStandard') }}</strong>
                <span class="bht-cell-sub">{{ form.cancellationPolicyCode || DEFAULT_POLICY_CODE }}</span>
              </div>
            </div>
          </el-card>

          <!-- Messages -->
          <el-card shadow="never" class="tm-card">
            <template #header><span class="tm-card-title">{{ bt('tmMessagesSection') }}</span></template>
            <el-form label-position="top" :disabled="!editable">
              <el-form-item :label="bt('tmCustomerMessage')">
                <el-input v-model="form.customerMessage" type="textarea" :autosize="{ minRows: 3, maxRows: 8 }" maxlength="2000" show-word-limit :placeholder="bt('tmCustomerMessagePlaceholder')" />
              </el-form-item>
              <el-form-item class="tm-internal">
                <template #label>
                  <span class="tm-internal-label"><el-icon><Lock /></el-icon> {{ bt('tmInternalNote') }}</span>
                </template>
                <el-input v-model="form.internalNote" type="textarea" :autosize="{ minRows: 2, maxRows: 6 }" maxlength="2000" show-word-limit :placeholder="bt('tmInternalNotePlaceholder')" />
                <span class="tm-internal-hint">{{ bt('tmInternalNoteHint') }}</span>
              </el-form-item>
            </el-form>
          </el-card>
        </div>

        <!-- Side column -->
        <aside class="tm-side">
          <el-card shadow="never" class="tm-card tm-sticky">
            <div class="tm-side-status">
              <span>{{ bt('tmVersionN', { n: version.versionNo }) }}</span>
              <el-tag :type="versionTag(version.status)" disable-transitions>{{ versionLabel(version.status) }}</el-tag>
              <el-tag v-if="proposal.status === 'WITHDRAWN'" type="danger" effect="plain" disable-transitions>{{ versionLabel('WITHDRAWN') }}</el-tag>
              <el-tag v-if="dirty" type="warning" effect="plain" disable-transitions>{{ bt('teUnsaved') }}</el-tag>
            </div>
            <dl class="tm-facts">
              <template v-if="version.sentTime">
                <dt>{{ bt('tmSentAt') }}</dt>
                <dd>{{ parseTime(version.sentTime, '{y}-{m}-{d} {h}:{i}') }}</dd>
              </template>
              <template v-if="version.validUntil">
                <dt>{{ bt('tmValidUntil') }}</dt>
                <dd :class="{ 'is-error': version.expired }">{{ parseTime(version.validUntil, '{y}-{m}-{d} {h}:{i}') }}<template v-if="version.expired"> ({{ bt('tmExpired') }})</template></dd>
              </template>
              <template v-if="version.status !== 'DRAFT'">
                <dt>{{ bt('tmViews') }}</dt>
                <dd>{{ version.viewCount ?? 0 }}<template v-if="version.firstViewedTime"> · {{ bt('tmFirstViewed', { date: parseTime(version.firstViewedTime, '{y}-{m}-{d} {h}:{i}') }) }}</template></dd>
              </template>
              <template v-if="version.acceptedTime">
                <dt>{{ bt('tmAcceptedAt') }}</dt>
                <dd>{{ parseTime(version.acceptedTime, '{y}-{m}-{d} {h}:{i}') }}</dd>
              </template>
              <template v-if="proposal.orderNo">
                <dt>{{ bt('tmOrder') }}</dt>
                <dd><el-link type="primary" @click="openOrder">{{ proposal.orderNo }}</el-link></dd>
              </template>
            </dl>

            <div class="tm-side-actions">
              <el-button v-if="editable" type="primary" :loading="saving" @click="saveDraft()">{{ bt('tmSaveDraft') }}</el-button>
              <el-button icon="View" @click="openPreview">{{ bt('tmPreview') }}</el-button>
              <el-button v-if="editable && canSend" type="success" icon="Promotion" @click="openSend">{{ bt('tmSend') }}</el-button>
              <el-button v-if="canEdit && canNewVersion" icon="DocumentCopy" @click="newVersion">{{ bt('tmNewVersion') }}</el-button>
              <el-button v-if="canSend && canExtend" icon="Timer" @click="openExtend">{{ bt('tmExtend') }}</el-button>
              <el-button v-if="canConvert && version.status === 'SENT' && !proposal.orderId" type="warning" plain icon="Tickets" @click="openConvert">{{ bt('tmConvertToOrder') }}</el-button>
              <el-button v-if="link" icon="Link" @click="copyLink">{{ bt('tmCopyLink') }}</el-button>
              <el-button v-if="canEdit && canWithdraw" type="danger" plain icon="CircleClose" @click="openWithdraw">{{ bt('tmWithdraw') }}</el-button>
            </div>
            <p v-if="!link && version.status !== 'DRAFT'" class="bht-cell-sub tm-link-hint">{{ bt('tmNoLinkYet') }}</p>
          </el-card>

          <el-card shadow="never" class="tm-card">
            <template #header><span class="tm-card-title">{{ bt('tmVersions') }}</span></template>
            <ul class="tm-versions">
              <li v-for="item in sortedVersions" :key="item.id" :class="{ 'is-current': String(item.id) === String(version.id) }" @click="selectVersion(item.id)">
                <div>
                  <strong>{{ bt('tmVersionN', { n: item.versionNo }) }}</strong>
                  <el-tag size="small" :type="versionTag(item.status)" disable-transitions>{{ versionLabel(item.status) }}</el-tag>
                </div>
                <span class="bht-cell-sub">
                  {{ item.sentTime ? bt('tmSentOn', { date: parseTime(item.sentTime, '{y}-{m}-{d}') }) : bt('tmNotSent') }}
                  <template v-if="item.totalPrice"> · {{ formatMoney(item.totalPrice, item.currency) }}</template>
                </span>
              </li>
            </ul>
          </el-card>
        </aside>
      </div>
    </div>

    <!-- Preview -->
    <el-drawer v-model="previewVisible" size="880px" :title="bt('tmPreviewTitle')" append-to-body>
      <p class="bht-cell-sub mb-3">{{ previewFromServer ? bt('tmPreviewFromServer') : bt('tmPreviewFromForm') }}</p>
      <proposal-preview v-if="previewData" :version="previewData" :title="proposal?.title" :proposal-no="proposal?.proposalNo" :customer-name="enquiry?.fullName" />
    </el-drawer>

    <!-- Create proposal -->
    <el-dialog v-model="createVisible" :title="bt('tmNewProposal')" width="480px" append-to-body>
      <el-form label-position="top" @submit.prevent>
        <el-form-item :label="bt('tmTitle')" required>
          <el-input v-model="createTitle" maxlength="200" show-word-limit :placeholder="bt('tmTitlePlaceholder')" />
        </el-form-item>
        <p class="bht-cell-sub">{{ bt('tmCreateHint') }}</p>
      </el-form>
      <template #footer>
        <el-button @click="createVisible = false">{{ bt('cancel') }}</el-button>
        <el-button type="primary" :loading="busy" @click="submitCreate">{{ bt('tmCreate') }}</el-button>
      </template>
    </el-dialog>

    <!-- Copy from tour -->
    <el-dialog v-model="copyVisible" :title="bt('tmCopyDaysFromTour')" width="520px" append-to-body>
      <el-form label-position="top">
        <el-form-item :label="bt('tmTour')" required>
          <el-select v-model="copyForm.tourId" filterable remote :remote-method="searchTours" :loading="tourSearching" :placeholder="bt('tmBasedOnTourPlaceholder')" style="width: 100%">
            <el-option v-for="tour in tourOptions" :key="tour.id" :label="tour.label" :value="tour.id" />
          </el-select>
        </el-form-item>
        <el-form-item :label="bt('tmStartDate')">
          <el-date-picker v-model="copyForm.startDate" type="date" value-format="YYYY-MM-DD" style="width: 100%" />
        </el-form-item>
        <el-form-item :label="bt('tmCopyMode')">
          <el-radio-group v-model="copyForm.replace">
            <el-radio :value="true">{{ bt('tmCopyReplace') }}</el-radio>
            <el-radio :value="false">{{ bt('tmCopyAppend') }}</el-radio>
          </el-radio-group>
        </el-form-item>
        <p class="bht-cell-sub">{{ bt('tmCopyHint') }}</p>
      </el-form>
      <template #footer>
        <el-button @click="copyVisible = false">{{ bt('cancel') }}</el-button>
        <el-button type="primary" :loading="busy" @click="submitCopy">{{ bt('tmCopy') }}</el-button>
      </template>
    </el-dialog>

    <!-- Send -->
    <el-dialog v-model="sendVisible" :title="bt('tmSendTitle', { n: version?.versionNo ?? 1 })" width="560px" append-to-body>
      <el-alert v-if="problems.length" type="error" :closable="false" show-icon :title="bt('tmCannotSend')" class="mb-3">
        <ul class="tm-problems">
          <li v-for="key in problems" :key="key">{{ bt(key) }}</li>
        </ul>
      </el-alert>
      <template v-else>
        <dl class="tm-facts">
          <dt>{{ bt('tmSendTo') }}</dt>
          <dd>{{ enquiry?.customerEmail || enquiry?.emailAddress || '-' }}</dd>
          <dt>{{ bt('tmTotalPrice') }}</dt>
          <dd>{{ formatMoney(form.totalPrice, form.currency) }}</dd>
          <dt>{{ bt('tmValidUntil') }}</dt>
          <dd>{{ bt('tmValidUntilAfterSend', { days: form.validDays || DEFAULT_VALID_DAYS, date: sendValidUntil }) }}</dd>
        </dl>
        <p v-if="hasSentVersion" class="bht-cell-sub">{{ bt('tmSendSupersedes') }}</p>
        <p v-if="dirty" class="bht-cell-sub">{{ bt('tmSendSavesFirst') }}</p>
        <p v-if="dropped.length" class="tm-warn">{{ bt('tmQSendDropped', { sections: droppedNames }) }}</p>
        <el-checkbox v-model="sendForm.sendEmail">{{ bt('tmSendEmail') }}</el-checkbox>
        <el-input v-model="sendForm.message" type="textarea" class="mt-2" maxlength="2000" show-word-limit :autosize="{ minRows: 2, maxRows: 6 }" :placeholder="bt('tmSendMessagePlaceholder')" />
      </template>
      <template #footer>
        <el-button @click="sendVisible = false">{{ bt('cancel') }}</el-button>
        <el-button type="success" :disabled="problems.length > 0" :loading="busy" @click="submitSend">{{ bt('tmSendNow') }}</el-button>
      </template>
    </el-dialog>

    <!-- Extend -->
    <el-dialog v-model="extendVisible" :title="bt('tmExtend')" width="460px" append-to-body>
      <el-form label-position="top">
        <el-form-item :label="bt('tmExtendDays')" required>
          <el-input-number v-model="extendForm.days" :min="1" :max="60" />
        </el-form-item>
        <el-form-item :label="bt('tmNote')" required>
          <el-input v-model="extendForm.note" type="textarea" maxlength="500" :placeholder="bt('tmExtendNotePlaceholder')" />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="extendVisible = false">{{ bt('cancel') }}</el-button>
        <el-button type="primary" :loading="busy" @click="submitExtend">{{ bt('confirm') }}</el-button>
      </template>
    </el-dialog>

    <!-- Withdraw -->
    <el-dialog v-model="withdrawVisible" :title="bt('tmWithdraw')" width="460px" append-to-body>
      <p>{{ bt('tmWithdrawHint') }}</p>
      <el-input v-model="withdrawNote" type="textarea" maxlength="500" :placeholder="bt('tmWithdrawNotePlaceholder')" />
      <template #footer>
        <el-button @click="withdrawVisible = false">{{ bt('cancel') }}</el-button>
        <el-button type="danger" :loading="busy" @click="submitWithdraw">{{ bt('tmWithdraw') }}</el-button>
      </template>
    </el-dialog>

    <!-- Convert to order -->
    <el-dialog v-model="convertVisible" :title="bt('tmConvertToOrder')" width="520px" append-to-body>
      <p>{{ bt('tmConvertHint') }}</p>
      <el-form label-position="top">
        <el-form-item :label="bt('tmPaymentPlan')" required>
          <el-radio-group v-model="convertForm.paymentPlan">
            <el-radio value="DEPOSIT" :disabled="!deposit.depositAllowed">{{ bt('tmPlanDeposit', { amount: formatMoney(deposit.dueNow, form.currency) }) }}</el-radio>
            <el-radio value="FULL">{{ bt('tmPlanFull', { amount: formatMoney(form.totalPrice, form.currency) }) }}</el-radio>
          </el-radio-group>
        </el-form-item>
        <el-form-item :label="bt('tmConvertNote')" required>
          <el-input v-model="convertForm.note" type="textarea" maxlength="500" :placeholder="bt('tmConvertNotePlaceholder')" />
        </el-form-item>
      </el-form>
      <p v-if="!enquiry?.customerUserId" class="tm-warn">{{ bt('tmConvertNeedsAccount') }}</p>
      <template #footer>
        <el-button @click="convertVisible = false">{{ bt('cancel') }}</el-button>
        <el-button type="warning" :loading="busy" @click="submitConvert">{{ bt('tmCreateOrder') }}</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup name="TmProposalEditor" lang="ts">
import { getEnquiry, listEnquiryStaffOptions } from '@/api/boxhilltravel_manager/enquiry';
import type { StaffOptionVO } from '@/api/boxhilltravel_manager/enquiry/types';
import type { EnquiryDetailVO } from '@/api/boxhilltravel_manager/enquiry/types';
import { listTour, getTour } from '@/api/boxhilltravel_manager/tour';
import { tailorMadeMockOn } from '@/api/boxhilltravel_manager/tailor_made_mock/tmRequest';
import {
  convertProposalToOrder,
  copyProposalDaysFromTour,
  createProposal,
  createProposalVersion,
  extendProposalVersion,
  getProposalVersion,
  listProposalsByEnquiry,
  previewProposalVersion,
  replaceProposalDays,
  sendProposalVersion,
  updateProposalVersion,
  withdrawProposal
} from '@/api/boxhilltravel_manager/tm_proposal';
import type { TmProposalWithVersionsVO, TmVersionDetailVO, TmVersionHeaderForm } from '@/api/boxhilltravel_manager/tm_proposal/types';
import modal from '@/plugins/modal';
import { checkPermi } from '@/utils/permission';
import { parseTime } from '@/utils/ruoyi';
import { formatDay, snapshotOf } from '../tour_editor/editorUtils';
import { useBoxhillI18n } from '../useBoxhillI18n';
import { useMenuNav } from '../useMenuNav';
import EditableList from './components/EditableList.vue';
import ProposalDays from './components/ProposalDays.vue';
import ProposalPreview from './components/ProposalPreview.vue';
import QuotePageSections from './components/QuotePageSections.vue';
import {
  QUOTE_LIMITS,
  type QuoteSectionKey,
  type QuoteSectionsModel,
  cleanQuoteSections,
  cleanTransport,
  droppedSections,
  keepDropped,
  quoteSectionProblems
} from './quoteSections';
import {
  DEFAULT_DEPOSIT_PER_PERSON,
  DEFAULT_POLICY_CODE,
  DEFAULT_VALID_DAYS,
  type EditorDay,
  HOTEL_LEVELS,
  VERSION_STATUS_TAG,
  addDaysText,
  depositPreview,
  formatMoney,
  newDayKey,
  perPerson,
  proposalLink,
  roundMoney,
  sendProblems,
  todayText,
  tripDates
} from './tailorMade';
import { parseEnquiryMessage } from './enquirySource';
import { PROPOSAL_CREATE_ENABLED } from './tailorMade';
import { useTailorMadeLabels } from './useTailorMadeLabels';

type HeaderModel = Omit<TmVersionHeaderForm, 'totalPrice' | 'adults' | 'hotelLevel' | 'inclusions' | 'exclusions' | 'nonRefundableItems' | 'nonRefundableAmount'> & {
  totalPrice?: number;
  adults: number;
  hotelLevel?: string;
  inclusions: string[];
  exclusions: string[];
  headline?: string | null;
};

/** Tailor-made proposals are priced in USD only: the USD 500 deposit has no currency conversion */
const PROPOSAL_CURRENCY = 'USD';

const route = useRoute();
const router = useRouter();
const { bt } = useBoxhillI18n();
const { versionLabel, hotelLevelLabel, travellersText } = useTailorMadeLabels();
const { openPage } = useMenuNav();
const mockOn = tailorMadeMockOn();

const canAdd = PROPOSAL_CREATE_ENABLED && checkPermi(['boxhilltravel_manager:tm_proposal:add']);
const canEdit = checkPermi(['boxhilltravel_manager:tm_proposal:edit']);
const canSend = checkPermi(['boxhilltravel_manager:tm_proposal:send']);
const canConvert = checkPermi(['boxhilltravel_manager:tm_proposal:convert']);

const loading = ref(false);
const saving = ref(false);
const busy = ref(false);
const enquiry = ref<EnquiryDetailVO>();
const proposals = ref<TmProposalWithVersionsVO[]>([]);
const proposal = ref<TmProposalWithVersionsVO>();
const version = ref<TmVersionDetailVO>();

const emptyForm = (): HeaderModel => ({
  basedOnTourId: undefined,
  startDate: undefined,
  endDate: undefined,
  nights: undefined,
  adults: 2,
  children: 0,
  hotelLevel: undefined,
  hotelNotes: '',
  roomArrangement: '',
  introText: '',
  inclusions: [],
  exclusions: [],
  currency: 'USD',
  totalPrice: undefined,
  cancellationPolicyCode: DEFAULT_POLICY_CODE,
  validDays: DEFAULT_VALID_DAYS,
  customerMessage: '',
  internalNote: '',
  headline: ''
});
const form = ref<HeaderModel>(emptyForm());
/** Quote page sections of the version (letter, advisor, highlights, extras) */
const emptyQuote = (): QuoteSectionsModel => ({ advisorLetter: '', advisor: {}, highlights: [], addOns: [] });
const quote = ref<QuoteSectionsModel>(emptyQuote());
/** Sections the server did not keep on the last save (today's backend ignores them) */
const dropped = ref<QuoteSectionKey[]>([]);
const droppedNames = computed(() => dropped.value.map(key => bt(`tmQSection_${key}`)).join(', '));
const staffOptions = ref<StaffOptionVO[]>([]);
listEnquiryStaffOptions()
  .then(res => (staffOptions.value = res.data || []))
  .catch(() => undefined);
const days = ref<EditorDay[]>([]);
const savedSnapshot = ref('');
const headerFormRef = ref<ElFormInstance>();
const daysRef = ref<InstanceType<typeof ProposalDays>>();

const editable = computed(() => canEdit && version.value?.status === 'DRAFT' && proposal.value?.status !== 'WITHDRAWN');
const readOnlyReason = computed(() => {
  if (!canEdit) return bt('tmReadOnlyNoPermission');
  if (proposal.value?.status === 'WITHDRAWN') return bt('tmReadOnlyWithdrawn');
  return bt('tmReadOnlySent', { status: versionLabel(version.value?.status) });
});

const headerRules = computed(() => ({
  hotelLevel: [{ required: true, message: bt('tmHotelLevelRequired'), trigger: 'change' }],
  adults: [{ required: true, message: bt('tmAdultsRequired'), trigger: 'change' }],
  totalPrice: [{ required: true, validator: (_r: unknown, value: number, cb: (e?: Error) => void) => (Number(value) > 0 ? cb() : cb(new Error(bt('tmPriceRequired')))), trigger: 'blur' }]
}));

/* ---------- derived values ---------- */
const trip = computed(() => tripDates(form.value.startDate, days.value.length));
const pricePerPerson = computed(() => perPerson(form.value.totalPrice, form.value.adults, form.value.children));
const deposit = computed(() =>
  depositPreview({
    travellers: (form.value.adults || 0) + (form.value.children || 0),
    total: Number(form.value.totalPrice) || 0,
    startDate: form.value.startDate
  })
);
const depositExplanation = computed(() => {
  const pp = DEFAULT_DEPOSIT_PER_PERSON;
  if (deposit.value.depositAllowed) return bt('tmDepositRule', { amount: formatMoney(pp, form.value.currency) });
  if (deposit.value.reason === 'tooClose') return bt('tmFullTooClose');
  if (deposit.value.reason === 'noDate') return bt('tmFullNoDate');
  return bt('tmFullCovers');
});
const sortedVersions = computed(() => [...(proposal.value?.versions || [])].toSorted((a, b) => b.versionNo - a.versionNo));
const hasSentVersion = computed(() => sortedVersions.value.some(v => v.status === 'SENT'));
const canNewVersion = computed(
  () => !!proposal.value && !['ACCEPTED', 'WITHDRAWN'].includes(proposal.value.status) && !sortedVersions.value.some(v => v.status === 'DRAFT')
);
/** The API extends SENT versions only; an EXPIRED one needs a new version */
const canExtend = computed(() => version.value?.status === 'SENT' && proposal.value?.status !== 'WITHDRAWN' && !proposal.value?.orderId);
const canWithdraw = computed(() => !!proposal.value && !['ACCEPTED', 'WITHDRAWN'].includes(proposal.value.status));
const link = computed(() => (proposal.value ? proposalLink(proposal.value) : undefined));
const sendValidUntil = computed(() => addDaysText(todayText(), form.value.validDays || DEFAULT_VALID_DAYS));
const problems = computed(() =>
  sendProblems({
    dayCount: days.value.length,
    total: form.value.totalPrice,
    hotelLevel: form.value.hotelLevel,
    startDate: form.value.startDate,
    hasContact: !!(enquiry.value?.emailAddress || enquiry.value?.customerUserId)
  })
);
const versionTag = (status?: string) => VERSION_STATUS_TAG[status || ''] || 'info';

/* ---------- day numbers and dates follow the order and the start date ---------- */
watch(
  () => `${form.value.startDate}|${days.value.map(d => d.key).join(',')}`,
  () => {
    days.value.forEach((day, index) => {
      day.dayNumber = index + 1;
      day.sortOrder = index;
      day.dayDate = form.value.startDate ? addDaysText(form.value.startDate, index) : undefined;
    });
  }
);

/* ---------- loading ---------- */
const snapshot = () => snapshotOf({ form: form.value, quote: quote.value, days: days.value.map(({ key, ...rest }) => rest) });
const dirty = computed(() => !!version.value && editable.value && snapshot() !== savedSnapshot.value);

const applyVersion = (data: TmVersionDetailVO) => {
  version.value = data;
  form.value = {
    ...emptyForm(),
    basedOnTourId: data.basedOnTourId,
    startDate: data.startDate,
    endDate: data.endDate,
    nights: data.nights,
    adults: data.adults || 1,
    children: data.children ?? 0,
    hotelLevel: data.hotelLevel || undefined,
    hotelNotes: data.hotelNotes || '',
    roomArrangement: data.roomArrangement || '',
    introText: data.introText || '',
    inclusions: [...(data.inclusions || [])],
    exclusions: [...(data.exclusions || [])],
    currency: PROPOSAL_CURRENCY,
    totalPrice: Number(data.totalPrice) > 0 ? Number(data.totalPrice) : undefined,
    cancellationPolicyCode: data.cancellationPolicyCode || DEFAULT_POLICY_CODE,
    validDays: data.validDays || DEFAULT_VALID_DAYS,
    customerMessage: data.customerMessage || '',
    internalNote: data.internalNote || '',
    headline: data.headline || ''
  };
  quote.value = {
    advisorLetter: data.advisorLetter || '',
    advisor: { ...data.advisor },
    highlights: (data.highlights || []).map(item => ({ ...item })),
    addOns: (data.addOns || []).map(item => ({ ...item }))
  };
  days.value = (data.days || [])
    .toSorted((a, b) => a.dayNumber - b.dayNumber)
    .map(day => ({
      ...day,
      meals: day.meals || '[]',
      activities: (day.activities || []).map(act => ({ ...act, tip: act.tip ?? '' })),
      transport: (day.transport || []).map(leg => ({ ...leg })),
      key: newDayKey()
    }));
  ensureTourOption(data.basedOnTourId);
  nextTick(() => {
    savedSnapshot.value = snapshot();
    headerFormRef.value?.clearValidate();
  });
};

const loadVersion = async (versionId: string | number) => {
  const res = await getProposalVersion(versionId);
  if (res.data) applyVersion(res.data);
};

const loadProposals = async () => {
  const enquiryId = String(route.query.enquiryId || '');
  if (!enquiryId) return;
  const res = await listProposalsByEnquiry(enquiryId);
  proposals.value = res.data || [];
};

/** Version to open: ?versionId, else the draft, else the latest */
const pickVersionId = (p: TmProposalWithVersionsVO) => {
  const wanted = route.query.versionId ? String(route.query.versionId) : '';
  if (wanted && p.versions.some(v => String(v.id) === wanted)) return wanted;
  const sorted = [...p.versions].toSorted((a, b) => b.versionNo - a.versionNo);
  return (sorted.find(v => v.status === 'DRAFT') || sorted[0])?.id;
};

const load = async () => {
  dropped.value = [];
  const enquiryId = String(route.query.enquiryId || '');
  if (!enquiryId) {
    proposal.value = undefined;
    version.value = undefined;
    return;
  }
  loading.value = true;
  try {
    const [enquiryRes] = await Promise.all([getEnquiry(enquiryId), loadProposals()]);
    enquiry.value = enquiryRes.data;
    const wantedProposal = route.query.proposalId ? String(route.query.proposalId) : '';
    proposal.value = proposals.value.find(p => String(p.id) === wantedProposal) || proposals.value[0];
    if (proposal.value) {
      const versionId = pickVersionId(proposal.value);
      if (versionId) await loadVersion(versionId);
    } else {
      version.value = undefined;
      if (route.query.create === '1' && canAdd) openCreate();
    }
  } finally {
    loading.value = false;
  }
};

const reloadCurrent = async (versionId?: string | number) => {
  await loadProposals();
  proposal.value = proposals.value.find(p => String(p.id) === String(proposal.value?.id)) || proposals.value[0];
  const id = versionId ?? version.value?.id;
  if (id) await loadVersion(id);
};

const confirmDiscard = async () => {
  if (!dirty.value) return true;
  try {
    await modal.confirm(bt('tmDiscardChanges'));
    return true;
  } catch {
    return false;
  }
};

const selectProposal = async (id: string | number) => {
  if (!(await confirmDiscard())) return;
  router.replace({ query: { enquiryId: String(route.query.enquiryId), proposalId: String(id) } });
};

const selectVersion = async (id: string | number) => {
  if (String(id) === String(version.value?.id) || !(await confirmDiscard())) return;
  router.replace({ query: { enquiryId: String(route.query.enquiryId), proposalId: String(proposal.value?.id), versionId: String(id) } });
};

watch(
  () => [route.path, route.query.enquiryId, route.query.proposalId, route.query.versionId],
  ([path]) => {
    if (path === '/boxhilltravel_manager/enquiry/proposal') load();
  },
  { immediate: true }
);

onBeforeRouteLeave(async () => confirmDiscard());

/* ---------- tours (based-on / copy) ---------- */
const tourOptions = ref<Array<{ id: string | number; label: string }>>([]);
const tourSearching = ref(false);
const searchTours = async (keyword: string) => {
  tourSearching.value = true;
  try {
    const res = await listTour({ name: keyword?.trim() || undefined, pageNum: 1, pageSize: 20 } as any);
    const found = (res.data?.rows || []).map(t => ({ id: t.id, label: `${t.name}${t.durationDays ? ` (${t.durationDays} ${bt('days')})` : ''}` }));
    const keep = tourOptions.value.filter(o => String(o.id) === String(form.value.basedOnTourId) && !found.some(f => String(f.id) === String(o.id)));
    tourOptions.value = [...keep, ...found];
  } finally {
    tourSearching.value = false;
  }
};
const ensureTourOption = async (tourId?: string | number) => {
  if (!tourId || tourOptions.value.some(o => String(o.id) === String(tourId))) return;
  try {
    const res = await getTour(tourId);
    if (res.data) tourOptions.value = [...tourOptions.value, { id: res.data.id, label: res.data.name }];
  } catch {
    tourOptions.value = [...tourOptions.value, { id: tourId, label: `#${tourId}` }];
  }
};

/* ---------- save ---------- */
const headerPayload = (): TmVersionHeaderForm => ({
  basedOnTourId: form.value.basedOnTourId || undefined,
  startDate: form.value.startDate || undefined,
  endDate: trip.value.endDate,
  nights: days.value.length ? trip.value.nights : undefined,
  adults: form.value.adults,
  children: form.value.children ?? 0,
  hotelLevel: form.value.hotelLevel || '',
  hotelNotes: form.value.hotelNotes?.trim() || undefined,
  roomArrangement: form.value.roomArrangement?.trim() || undefined,
  introText: form.value.introText || undefined,
  inclusions: form.value.inclusions.map(s => s.trim()).filter(Boolean),
  exclusions: form.value.exclusions.map(s => s.trim()).filter(Boolean),
  currency: PROPOSAL_CURRENCY,
  totalPrice: roundMoney(Number(form.value.totalPrice) || 0),
  // No non-refundable items for tailor-made (owner decision 2026-12-18); the API still has the fields
  nonRefundableAmount: 0,
  nonRefundableItems: [],
  cancellationPolicyCode: form.value.cancellationPolicyCode || DEFAULT_POLICY_CODE,
  validDays: form.value.validDays || DEFAULT_VALID_DAYS,
  customerMessage: form.value.customerMessage || undefined,
  internalNote: form.value.internalNote || undefined,
  // Quote page sections (holidays#240), in the exact shapes the website reads; empty = null / []
  ...quoteSectionsPayload()
});

const quoteSectionsPayload = () => cleanQuoteSections({ headline: form.value.headline, ...quote.value } as any);

const daysPayload = () =>
  days.value.map(({ key, ...day }, index) => ({
    ...day,
    dayNumber: index + 1,
    sortOrder: index,
    title: day.title.trim(),
    transport: cleanTransport(day.transport),
    activities: (day.activities || [])
      .filter(act => act.title?.trim() || act.description?.trim())
      .map(act => ({ ...act, title: act.title.trim(), tip: act.tip?.trim() || null }))
  }));

/** Saves header and days. Returns false when something blocks the save. */
const saveDraft = async (silent = false): Promise<boolean> => {
  if (!version.value || !editable.value) return false;
  const valid = await headerFormRef.value?.validate().catch(() => false);
  if (!valid || !(Number(form.value.totalPrice) > 0)) {
    modal.msgWarning(bt('tmSaveNeeds'));
    return false;
  }
  if (days.value.some(day => !day.title?.trim() || day.activities?.some(act => !act.title?.trim() && act.description?.trim()))) {
    daysRef.value?.openFirstInvalid();
    modal.msgWarning(bt('tmDayTitleRequired'));
    return false;
  }
  const quoteProblems = quoteSectionProblems({ headline: form.value.headline, ...quote.value } as any, days.value);
  if (quoteProblems.length) {
    if (quoteProblems.includes('tmQProblemTransportFromTo')) daysRef.value?.openFirstInvalid();
    modal.msgWarning(quoteProblems.map(key => bt(key)).join(' '));
    return false;
  }
  saving.value = true;
  try {
    const versionId = version.value.id;
    const sentDays = daysPayload();
    const sent = { ...quoteSectionsPayload(), days: sentDays };
    await updateProposalVersion(versionId, headerPayload());
    if (days.value.length) await replaceProposalDays(versionId, sentDays);
    else if (version.value.days?.length) modal.msgWarning(bt('tmCannotClearDays'));
    await reloadCurrent(versionId);
    // Today's backend accepts but ignores the quote page fields: keep them on screen and say so
    const lost = droppedSections(sent, version.value ?? {});
    dropped.value = lost;
    if (lost.length) {
      await nextTick();
      const kept = keepDropped({ headline: form.value.headline, ...quote.value } as any, days.value, sent, lost);
      form.value.headline = kept.headline;
      quote.value = { advisorLetter: kept.advisorLetter, advisor: { ...kept.advisor }, highlights: kept.highlights || [], addOns: kept.addOns || [] };
      modal.msgWarning(bt('tmQDroppedText', { sections: droppedNames.value }));
    } else if (!silent) modal.msgSuccess(bt('tmDraftSaved'));
    return true;
  } catch {
    return false;
  } finally {
    saving.value = false;
  }
};

/* ---------- preview ---------- */
const previewVisible = ref(false);
const previewData = ref<Partial<TmVersionDetailVO>>();
const previewFromServer = ref(false);
const formAsVersion = (): Partial<TmVersionDetailVO> => ({
  ...version.value,
  ...headerPayload(),
  pricePerPerson: pricePerPerson.value,
  days: daysPayload(),
  validUntil: version.value?.validUntil || `${sendValidUntil.value} 23:59:59`,
  internalNote: undefined
});
const openPreview = async () => {
  if (!version.value) return;
  previewVisible.value = true;
  if (dirty.value) {
    previewFromServer.value = false;
    previewData.value = formAsVersion();
    return;
  }
  try {
    const res = await previewProposalVersion(version.value.id);
    previewData.value = { ...res.data, internalNote: undefined };
    previewFromServer.value = true;
  } catch {
    previewData.value = formAsVersion();
    previewFromServer.value = false;
  }
};

/* ---------- customer request ---------- */
const requestOpen = ref<string[]>(['request']);
const enquiryParsed = computed(() => parseEnquiryMessage(enquiry.value?.message));
const requestFields = computed(() => {
  const e = enquiry.value;
  const p = enquiryParsed.value;
  if (!e) return [];
  const travellers = e.adults || e.children ? travellersText(e.adults, e.children) : p.travellers;
  return [
    { label: bt('tmDestination'), value: e.destination || p.destination },
    { label: bt('tmTourToCustomise'), value: e.tourName || p.tour },
    { label: bt('tmWhen'), value: e.startDate || e.travelWhen || p.when },
    { label: bt('tmTravellers'), value: travellers },
    { label: bt('tmHotelLevelAsked'), value: p.hotelLevel },
    { label: bt('tmTravelStyle'), value: p.travelStyle },
    { label: bt('tmBudgetPp'), value: e.budgetPerPerson || p.budget }
  ].filter(item => item.value);
});

/* ---------- create ---------- */
const createVisible = ref(false);
const createTitle = ref('');
const openCreate = () => {
  const e = enquiry.value;
  const destination = e?.destination || enquiryParsed.value.destination;
  createTitle.value = destination ? bt('tmDefaultTitle', { destination }) : enquiryParsed.value.tour || '';
  createVisible.value = true;
};
const submitCreate = async () => {
  if (!enquiry.value || !createTitle.value.trim()) {
    modal.msgWarning(bt('tmTitleRequired'));
    return;
  }
  busy.value = true;
  try {
    const res = await createProposal({ enquiryId: enquiry.value.id, title: createTitle.value.trim() });
    createVisible.value = false;
    modal.msgSuccess(bt('tmProposalCreated'));
    router.replace({ query: { enquiryId: String(enquiry.value.id), proposalId: String(res.data) } });
  } finally {
    busy.value = false;
  }
};

/* ---------- copy from tour ---------- */
const copyVisible = ref(false);
const copyForm = reactive<{ tourId?: string | number; startDate?: string; replace: boolean }>({ replace: true });
const openCopy = () => {
  Object.assign(copyForm, { tourId: form.value.basedOnTourId, startDate: form.value.startDate, replace: true });
  if (!tourOptions.value.length) searchTours('');
  copyVisible.value = true;
};
const submitCopy = async () => {
  if (!version.value || !copyForm.tourId) {
    modal.msgWarning(bt('tmTourRequired'));
    return;
  }
  if (copyForm.replace && days.value.length) {
    try {
      await modal.confirm(bt('tmCopyReplaceConfirm', { n: days.value.length }));
    } catch {
      return;
    }
  }
  busy.value = true;
  try {
    // Unsaved header edits would be lost on reload: save them first when the form is complete
    if (dirty.value && Number(form.value.totalPrice) > 0 && form.value.hotelLevel) {
      const ok = await saveDraft(true);
      if (!ok) return;
    }
    await copyProposalDaysFromTour(version.value.id, { tourId: copyForm.tourId, startDate: copyForm.startDate || undefined, replace: copyForm.replace });
    copyVisible.value = false;
    await reloadCurrent(version.value.id);
    modal.msgSuccess(bt('tmCopied'));
  } finally {
    busy.value = false;
  }
};

/* ---------- send ---------- */
const sendVisible = ref(false);
const sendForm = reactive({ sendEmail: true, message: '' });
const openSend = () => {
  sendForm.sendEmail = true;
  sendForm.message = '';
  sendVisible.value = true;
};
const submitSend = async () => {
  if (!version.value || problems.value.length) return;
  busy.value = true;
  try {
    if (dirty.value && !(await saveDraft(true))) return;
    const versionId = version.value.id;
    await sendProposalVersion(versionId, { sendEmail: sendForm.sendEmail, message: sendForm.message.trim() || undefined });
    sendVisible.value = false;
    await reloadCurrent(versionId);
    modal.alertSuccess(bt(sendForm.sendEmail ? 'tmSentDone' : 'tmSentDoneNoEmail', { date: parseTime(version.value?.validUntil, '{y}-{m}-{d} {h}:{i}') || '-' }));
  } finally {
    busy.value = false;
  }
};

/* ---------- versions ---------- */
const newVersion = async () => {
  if (!proposal.value || !(await confirmDiscard())) return;
  busy.value = true;
  try {
    const res = await createProposalVersion(proposal.value.id);
    modal.msgSuccess(bt('tmVersionCreated'));
    router.replace({ query: { enquiryId: String(route.query.enquiryId), proposalId: String(proposal.value.id), versionId: String(res.data) } });
  } finally {
    busy.value = false;
  }
};

/* ---------- extend ---------- */
const extendVisible = ref(false);
const extendForm = reactive({ days: 7, note: '' });
const openExtend = () => {
  Object.assign(extendForm, { days: 7, note: '' });
  extendVisible.value = true;
};
const submitExtend = async () => {
  if (!version.value || !extendForm.note.trim()) {
    modal.msgWarning(bt('tmNoteRequired'));
    return;
  }
  busy.value = true;
  try {
    await extendProposalVersion(version.value.id, { days: extendForm.days, note: extendForm.note.trim() });
    extendVisible.value = false;
    await reloadCurrent();
    modal.msgSuccess(bt('tmExtended', { date: parseTime(version.value?.validUntil, '{y}-{m}-{d}') || '-' }));
  } finally {
    busy.value = false;
  }
};

/* ---------- withdraw ---------- */
const withdrawVisible = ref(false);
const withdrawNote = ref('');
const openWithdraw = () => {
  withdrawNote.value = '';
  withdrawVisible.value = true;
};
const submitWithdraw = async () => {
  if (!proposal.value || !withdrawNote.value.trim()) {
    modal.msgWarning(bt('tmNoteRequired'));
    return;
  }
  busy.value = true;
  try {
    await withdrawProposal(proposal.value.id, { note: withdrawNote.value.trim() });
    withdrawVisible.value = false;
    await reloadCurrent();
    modal.msgSuccess(bt('tmWithdrawn'));
  } finally {
    busy.value = false;
  }
};

/* ---------- convert ---------- */
const convertVisible = ref(false);
const convertForm = reactive<{ paymentPlan: 'DEPOSIT' | 'FULL'; note: string }>({ paymentPlan: 'DEPOSIT', note: '' });
const openConvert = () => {
  Object.assign(convertForm, { paymentPlan: deposit.value.depositAllowed ? 'DEPOSIT' : 'FULL', note: '' });
  convertVisible.value = true;
};
const submitConvert = async () => {
  if (!version.value || !convertForm.note.trim()) {
    modal.msgWarning(bt('tmNoteRequired'));
    return;
  }
  try {
    await modal.confirm(bt('tmConvertConfirm'));
  } catch {
    return;
  }
  busy.value = true;
  try {
    const res = await convertProposalToOrder(version.value.id, { paymentPlan: convertForm.paymentPlan, note: convertForm.note.trim() });
    convertVisible.value = false;
    await reloadCurrent();
    modal.msgSuccess(bt('tmOrderCreated', { orderNo: res.data?.orderNo || '-' }));
  } finally {
    busy.value = false;
  }
};

/* ---------- links ---------- */
const copyLink = async () => {
  if (!link.value) return;
  try {
    await navigator.clipboard.writeText(link.value);
    modal.msgSuccess(bt('tmLinkCopied'));
  } catch {
    modal.alert(link.value);
  }
};
const openOrder = () => proposal.value?.orderNo && openPage('boxhilltravel_manager/order', { orderNo: proposal.value.orderNo });
const backToEnquiries = () => router.push({ path: '/boxhilltravel_manager/enquiry', query: route.query.enquiryId ? { id: String(route.query.enquiryId) } : {} });
</script>

<style scoped>
.tm-topbar {
  margin-bottom: 12px;
}

.tm-topbar :deep(.el-card__body) {
  padding: 12px 16px;
}

.tm-topbar-row {
  display: flex;
  align-items: center;
  gap: 16px;
  flex-wrap: wrap;
}

.tm-topbar-title {
  flex: 1 1 auto;
  min-width: 0;
}

.tm-topbar-title h2 {
  margin: 0;
  font-size: 18px;
  font-weight: 600;
}

.tm-topbar-title p {
  margin: 2px 0 0;
}

.tm-topbar-actions {
  display: flex;
  align-items: center;
  gap: 8px;
}

.tm-body {
  min-height: 240px;
}

.tm-empty {
  padding: 40px 0;
  text-align: center;
}

.tm-layout {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 320px;
  gap: 12px;
  align-items: start;
}

.tm-card {
  margin-bottom: 12px;
}

.tm-card-title {
  font-weight: 600;
}

.tm-sticky {
  position: sticky;
  top: 8px;
}

.tm-grid {
  display: grid;
  gap: 0 14px;
}

.tm-grid--2 {
  grid-template-columns: repeat(2, minmax(0, 1fr));
}

.tm-grid--4 {
  grid-template-columns: repeat(4, minmax(0, 1fr));
}

.tm-span-2 {
  grid-column: span 2;
}

.tm-span-3 {
  grid-column: span 3;
}

.tm-span-4 {
  grid-column: span 4;
}

.tm-subtitle {
  margin: 4px 0 8px;
  font-size: 14px;
  font-weight: 600;
}

.tm-change-text {
  margin: 4px 0 0;
  white-space: pre-wrap;
}

.is-error {
  color: var(--el-color-danger);
}

.tm-deposit {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 10px;
}

.tm-deposit > div {
  display: flex;
  flex-direction: column;
  gap: 2px;
  padding: 10px 12px;
  border-radius: 6px;
  background: var(--el-fill-color-lighter);
}

.tm-deposit-label {
  font-size: 12px;
  color: var(--el-text-color-secondary);
}

.tm-internal :deep(.el-textarea__inner) {
  background: var(--el-color-warning-light-9);
  border-color: var(--el-color-warning-light-5);
}

.tm-internal-label {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  color: var(--el-color-warning-dark-2);
  font-weight: 600;
}

.tm-internal-hint {
  font-size: 12px;
  color: var(--el-color-warning-dark-2);
}

.tm-side-status {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 6px;
  font-weight: 600;
}

.tm-facts {
  display: grid;
  grid-template-columns: auto 1fr;
  gap: 6px 12px;
  margin: 12px 0;
  font-size: 13px;
}

.tm-facts dt {
  color: var(--el-text-color-secondary);
}

.tm-facts dd {
  margin: 0;
}

.tm-side-actions {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.tm-side-actions .el-button {
  width: 100%;
  margin-left: 0;
}

.tm-link-hint {
  margin: 8px 0 0;
}

.tm-versions {
  margin: 0;
  padding: 0;
  list-style: none;
}

.tm-versions li {
  display: flex;
  flex-direction: column;
  gap: 2px;
  padding: 8px 10px;
  margin-bottom: 4px;
  border-radius: 6px;
  cursor: pointer;
}

.tm-versions li > div {
  display: flex;
  align-items: center;
  gap: 6px;
}

.tm-versions li:hover {
  background: var(--el-fill-color-light);
}

.tm-versions li.is-current {
  background: var(--el-color-primary-light-9);
}

.tm-problems {
  margin: 4px 0 0;
  padding-left: 18px;
}

.tm-warn {
  color: var(--el-color-warning-dark-2);
  font-size: 13px;
}

@media (max-width: 1200px) {
  .tm-layout {
    grid-template-columns: minmax(0, 1fr);
  }

  .tm-sticky {
    position: static;
  }
}

@media (max-width: 900px) {
  .tm-grid--4,
  .tm-grid--2,
  .tm-deposit {
    grid-template-columns: minmax(0, 1fr);
  }

  .tm-span-2,
  .tm-span-3,
  .tm-span-4 {
    grid-column: auto;
  }
}

.tm-request :deep(.el-collapse-item__header) {
  padding: 0 12px;
  font-weight: 600;
}

.tm-request :deep(.el-collapse-item__content) {
  padding: 0 12px 12px;
}

.tm-request-grid {
  display: grid;
  grid-template-columns: max-content 1fr;
  gap: 4px 12px;
  margin: 0 0 8px;
  font-size: 13px;
}

.tm-request-grid dt {
  color: var(--el-text-color-secondary);
}

.tm-request-grid dd {
  margin: 0;
}

.tm-request-message {
  max-height: 160px;
  overflow: auto;
  padding: 8px 10px;
  font-size: 13px;
  white-space: pre-wrap;
  word-break: break-word;
  background: var(--el-fill-color-lighter);
  border-radius: 4px;
}
</style>
