<template>
  <div class="p-2 page-shell boxhilltravel_manager-order-page">
    <bht-filter-panel ref="queryFormRef" v-model:show="showSearch" :model="queryParams" :ignore-keys="['status']" :extra="[dateRange]" @search="searchFromFilters" @reset="resetQuery">
      <el-form-item :label="bt('orderNo')" prop="orderNo">
        <el-input v-model="queryParams.orderNo" :placeholder="bt('orderNo')" clearable />
      </el-form-item>
      <el-form-item :label="bt('customer')" prop="customerKeyword">
        <el-input
          v-model="queryParams.customerKeyword"
          :placeholder="bt('customerOrTravellerSearch')"
          clearable
        />
      </el-form-item>
      <el-form-item :label="bt('tour')" prop="tourName">
        <el-input
          v-model="queryParams.tourName"
          :placeholder="bt('tourName')"
          clearable
        />
      </el-form-item>
      <el-form-item v-if="staffOn" :label="bt('osSource')" prop="orderSource">
        <el-select v-model="queryParams.orderSource" clearable :placeholder="bt('osAll')" data-testid="order-source-filter" @change="handleQuery">
          <el-option v-for="s in ORDER_SOURCES" :key="s" :label="bt(`osSource_${s}`)" :value="s" />
        </el-select>
      </el-form-item>
      <el-form-item class="bht-filter-span-2" :label="bt('created')">
        <el-date-picker
          v-model="dateRange"
          value-format="YYYY-MM-DD HH:mm:ss"
          type="daterange"
          range-separator="-"
          :start-placeholder="bt('start')"
          :end-placeholder="bt('end')"
          :default-time="[new Date(2000, 1, 1, 0, 0, 0), new Date(2000, 1, 1, 23, 59, 59)]"
          @change="handleQuery"
        />
      </el-form-item>
      <el-form-item class="bht-filter-span-2" :label="bt('departure')">
        <el-date-picker
          v-model="departureDateRange"
          value-format="YYYY-MM-DD"
          type="daterange"
          range-separator="-"
          :start-placeholder="bt('start')"
          :end-placeholder="bt('end')"
          @change="handleQuery"
        />
      </el-form-item>
    </bht-filter-panel>

    <el-card shadow="hover" class="table-panel">
      <template #header>
        <div class="toolbar-shell">
          <div class="table-heading">
            <h3>{{ bt('orders') }}</h3>
          </div>
          <div class="toolbar-actions">
            <el-button v-if="staffOn && canCreateOrder" type="primary" icon="Plus" data-testid="order-create" @click="createOpen = true">{{ bt('coTitle') }}</el-button>
            <el-button
              v-hasPermi="['boxhilltravel_manager:order:export']"
              type="info"
              plain
              icon="Download"
              :disabled="loading"
              @click="handleExport"
            >
              {{ bt('exportList') }}
            </el-button>
            <right-toolbar v-model:show-search="showSearch" :search="false" @query-table="getList"></right-toolbar>
          </div>
        </div>
      </template>

      <div class="status-bar">
        <el-radio-group :model-value="statusTab" size="default" class="status-tabs" @change="handleStatusTab">
          <el-radio-button value="all">{{ bt('allOrders') }}</el-radio-button>
          <el-radio-button v-for="item in orderStatusOptions" :key="item.value" :value="item.value">
            {{ item.label }}
          </el-radio-button>
          <el-radio-button value="toMark">{{ bt('toMarkTraveledTab') }}</el-radio-button>
        </el-radio-group>
        <el-switch v-if="statusTab === 'all'" v-model="showAbandoned" :active-text="bt('showAllOrders')" />
        <el-select v-if="tripOn" v-model="progressFilter" clearable :placeholder="bt('tpFilter')" class="trip-filter" data-testid="order-trip-filter" @change="handleQuery">
          <el-option v-for="f in PROGRESS_FILTERS" :key="f" :label="bt(`tpFilter${f}`)" :value="f" />
        </el-select>
      </div>
      <p v-if="progressFilter && pageOnlyFilter" class="muted list-note">{{ bt('tpFilterPageOnly') }}</p>
      <div v-if="staffOn && sourceCounts.length" class="source-counts" data-testid="order-source-counts">
        <span class="muted">{{ bt('osCountTitle') }}</span>
        <el-check-tag
          v-for="c in sourceCounts"
          :key="c.source"
          :checked="queryParams.orderSource === c.source"
          @change="toggleSource(c.source)"
        >
          {{ bt(`osSource_${c.source}`) }} {{ c.count }}
        </el-check-tag>
        <span v-if="pageOnlyFilter" class="muted">{{ bt('osPageOnly') }}</span>
      </div>
      <p v-if="hidingAbandoned" class="muted list-note" data-testid="orders-hiding-abandoned">
        {{ bt('hiddenAbandoned') }}
      </p>
      <p v-if="queryParams.status === ORDER_STATUS_CONFIRMED" class="muted list-note">{{ bt('orderStatusNotice') }}</p>
      <p v-if="textSearch && statusTab === 'all'" class="muted list-note" data-testid="orders-all-statuses">{{ bt('ordersSearchAllStatuses') }}</p>
      <el-alert
        v-if="toMarkMode"
        type="info"
        show-icon
        :closable="false"
        class="mb-3"
        :title="bt(toMarkPartial ? 'toMarkTraveledNoticePartial' : 'toMarkTraveledNotice', { n: toMarkRows.length, limit: TO_MARK_SCAN_LIMIT })"
      />
      <el-alert v-if="queryParams.customerKeyword && routeCustomer" type="info" :closable="false" class="mb-3">
        <template #title>
          {{ bt('ordersForCustomer', { customer: queryParams.customerKeyword }) }}
          <el-button link type="primary" class="ml-2" @click="clearCustomerFilter">{{ bt('showAllCustomers') }}</el-button>
        </template>
      </el-alert>

      <el-table v-loading="loading" border class="data-table" :data="visibleOrderList">

        <template #empty>

          <bht-empty :filtered="filtersInUse" @clear="resetQuery" />

        </template>
        <el-table-column :label="bt('orderNo')" prop="orderNo" min-width="150">
          <template #default="scope">
            <span class="bht-cell-main cell-line">{{ scope.row.orderNo }}</span>
            <span class="bht-cell-sub cell-line" :title="bt('created')">{{ parseTime(scope.row.createTime) }}</span>
          </template>
        </el-table-column>
        <el-table-column :label="bt('status')" align="center" prop="status" width="100">
          <template #default="scope">
            <el-tag size="small" :type="statusTagType(scope.row.status)">{{ orderStatusLabel(scope.row.status) }}</el-tag>
          </template>
        </el-table-column>
        <el-table-column v-if="tripOn" :label="bt('tpTitle')" align="center" width="150">
          <template #default="scope">
            <trip-progress-strip
              v-if="TRIP_STATUSES.includes(Number(scope.row.status))"
              compact
              :steps="tripSteps(scope.row as OrderVO)"
              :changes="tripChangeCount(scope.row as OrderVO)"
            />
            <span v-else class="bht-cell-sub">-</span>
          </template>
        </el-table-column>
        <el-table-column :label="bt('customer')" min-width="205">
          <template #default="scope">
            <el-tooltip placement="top" :show-after="300">
              <template #content>
                <div v-for="line in customerLines(scope.row as OrderVO)" :key="line">{{ line }}</div>
              </template>
              <div class="customer-cell">
                <div class="customer-name-line">
                  <span class="bht-cell-main cell-line">{{ customerName(scope.row as OrderVO) }}</span>
                  <el-icon
                    v-if="contactPreferenceIcon(scope.row as OrderVO)"
                    class="contact-pref-icon"
                    :aria-label="contactPreferenceHint(scope.row as OrderVO)"
                    data-testid="order-contact-pref-icon"
                  >
                    <component :is="contactPreferenceIcon(scope.row as OrderVO)" />
                  </el-icon>
                </div>
                <div class="bht-cell-sub cell-line">{{ scope.row.contactEmail || scope.row.customerEmail || '-' }}</div>
              </div>
            </el-tooltip>
            <a
              v-if="whatsappLink(scope.row.contactPhone)"
              class="bht-cell-sub phone-link cell-line"
              :href="whatsappLink(scope.row.contactPhone)"
              target="_blank"
              rel="noopener noreferrer"
              :title="bt('openWhatsApp')"
            >
              {{ scope.row.contactPhone }}
            </a>
            <div v-else-if="scope.row.contactPhone" class="bht-cell-sub cell-line">{{ scope.row.contactPhone }}</div>
          </template>
        </el-table-column>
        <el-table-column v-if="staffOn" :label="bt('osSource')" align="center" width="96">
          <template #default="scope">
            <el-tag size="small" :type="sourceOf(scope.row).startsWith('WEB') ? 'info' : 'success'" effect="plain">{{ bt(`osSource_${sourceOf(scope.row)}`) }}</el-tag>
            <div v-if="scope.row.createdByStaffName" class="bht-cell-sub cell-line">{{ bt('osByStaff') }}</div>
          </template>
        </el-table-column>
        <el-table-column :label="bt('tour')" prop="tourName" min-width="140" show-overflow-tooltip />
        <el-table-column :label="bt('departure')" align="center" prop="departureDate" width="115">
          <template #default="scope">
            <span>{{ parseTime(scope.row.departureDate, '{y}-{m}-{d}') }}</span>
            <div v-if="toMarkMode && scope.row.returnDate" class="bht-cell-sub cell-line" :title="bt('return')">
              {{ bt('returnShort') }} {{ parseTime(scope.row.returnDate, '{y}-{m}-{d}') }}
            </div>
          </template>
        </el-table-column>
        <el-table-column :label="bt('travellers')" align="center" prop="travelerCount" width="80" />
        <el-table-column :label="bt('passports')" align="center" width="90">
          <template #default="scope">
            <el-tag v-if="scope.row.passportComplete === false" type="danger" size="small">{{ bt('passportMissing') }}</el-tag>
            <el-tag v-else-if="scope.row.passportComplete === true" type="success" size="small">{{ bt('passportOk') }}</el-tag>
            <span v-else>-</span>
          </template>
        </el-table-column>
        <el-table-column :label="bt('totalAmount')" align="right" width="125" class-name="amount-col">
          <template #default="scope">
            <span>{{ formatMoney(scope.row.totalAmount, scope.row.currency) }}</span>
          </template>
        </el-table-column>
        <el-table-column :label="bt('paid')" align="right" width="125" class-name="amount-col">
          <template #default="scope">
            <span>{{ formatMoney(scope.row.paidAmount, scope.row.currency) }}</span>
          </template>
        </el-table-column>
        <el-table-column :label="bt('refundedShort')" align="right" width="125" class-name="amount-col">
          <template #default="scope">
            <span :class="{ 'zero-amount': !(Number(scope.row.refundedAmount) > 0) }">
              {{ formatMoney(scope.row.refundedAmount || 0, scope.row.currency) }}
            </span>
          </template>
        </el-table-column>
        <el-table-column :label="bt('action')" align="center" width="130" fixed="right">
          <template #default="scope">
            <div class="bht-row-actions">
              <el-button v-hasPermi="['boxhilltravel_manager:order:query']" link type="primary" @click="handleView(scope.row)">{{ bt('view') }}</el-button>
              <el-dropdown v-if="rowMoreActions(scope.row as OrderVO).length" trigger="click" @command="(cmd: string) => handleRowMore(cmd, scope.row as OrderVO)">
                <el-button link type="primary">{{ bt('more') }}<el-icon class="bht-more-caret"><ArrowDown /></el-icon></el-button>
                <template #dropdown>
                  <el-dropdown-menu>
                    <el-dropdown-item v-if="rowMoreActions(scope.row as OrderVO).includes('refund')" command="refund" icon="RefreshLeft" :disabled="refundOpening || refundSubmitting">{{ bt('refundOrder') }}</el-dropdown-item>
                    <el-dropdown-item v-if="rowMoreActions(scope.row as OrderVO).includes('markTraveled')" command="markTraveled" icon="CircleCheck">{{ bt('markTraveled') }}</el-dropdown-item>
                    <el-dropdown-item v-if="rowMoreActions(scope.row as OrderVO).includes('confirm')" command="confirm" icon="CircleCheck">{{ bt('confirmOrderAction') }}</el-dropdown-item>
                    <el-dropdown-item v-if="rowMoreActions(scope.row as OrderVO).includes('cancelOrder')" command="cancelOrder" icon="CircleClose">{{ bt('cancelOrderAction') }}</el-dropdown-item>
                  </el-dropdown-menu>
                </template>
              </el-dropdown>
            </div>
          </template>
        </el-table-column>
      </el-table>

      <create-order-dialog v-model:visible="createOpen" @created="getList" />

      <pagination
        v-show="shownTotal > 0"
        v-model:page="queryParams.pageNum"
        v-model:limit="queryParams.pageSize"
        :total="shownTotal"
        @pagination="getList"
      />
    </el-card>

    <el-drawer v-model="detailVisible" :title="bt('orderDetail')" size="72%" append-to-body destroy-on-close>
      <div v-if="detail" class="order-detail">
        <el-card shadow="never">
          <template #header>
            <div class="detail-header">
              <div>
                <h3>{{ detail.orderNo }}</h3>
                <p>{{ detail.tourName }}</p>
              </div>
              <div class="detail-header-actions">
                <el-tag :type="statusTagType(detail.status)">{{ orderStatusLabel(detail.status) }}</el-tag>
                <el-button
                  v-if="canConfirm(detail)"
                  v-hasPermi="['boxhilltravel_manager:order:confirm']"
                  type="primary"
                  :loading="confirmSubmitting"
                  @click="handleConfirm(detail)"
                >
                  {{ bt('confirmOrderAction') }}
                </el-button>
                <el-button
                  v-if="canResendConfirmation(detail)"
                  v-hasPermi="['boxhilltravel_manager:order:confirm']"
                  :loading="resendSubmitting"
                  @click="handleResendConfirmation(detail)"
                >
                  {{ bt('resendConfirmation') }}
                </el-button>
                <el-button
                  v-if="canCancel(detail)"
                  v-hasPermi="['boxhilltravel_manager:order:cancel']"
                  type="danger"
                  plain
                  @click="handleOpenCancel(detail)"
                >
                  {{ bt('cancelOrderAction') }}
                </el-button>
              </div>
            </div>
          </template>
          <el-descriptions :column="3" border>
            <el-descriptions-item :label="bt('departure')">
              {{ parseTime(detail.departureDate, '{y}-{m}-{d}') }}
            </el-descriptions-item>
            <el-descriptions-item :label="bt('return')">
              {{ parseTime(detail.returnDate, '{y}-{m}-{d}') }}
            </el-descriptions-item>
            <el-descriptions-item :label="bt('travellers')">{{ detail.travelerCount }}</el-descriptions-item>
            <el-descriptions-item :label="bt('created')">{{ parseTime(detail.createTime) }}</el-descriptions-item>
            <el-descriptions-item :label="bt('terms')">
              {{ detail.termsAccepted ? bt('accepted') : bt('no') }}
            </el-descriptions-item>
            <el-descriptions-item :label="bt('payment')">
              {{ paymentStatusLabel(detail.payment?.status) }}
            </el-descriptions-item>
            <el-descriptions-item :label="bt('paymentDeadline')">
              {{ parseTime(detail.paymentDeadline) || '-' }}
            </el-descriptions-item>
            <el-descriptions-item :label="bt('paidAmount')">
              {{ formatMoney(detail.paidAmount, detail.currency) }}
            </el-descriptions-item>
            <el-descriptions-item :label="bt('totalAmount')">
              {{ formatMoney(detail.totalAmount, detail.currency) }}
            </el-descriptions-item>
            <el-descriptions-item v-if="detail.remark" :label="bt('customerRemark')" :span="3">
              <span class="remark-text">{{ detail.remark }}</span>
            </el-descriptions-item>
          </el-descriptions>
          <p v-if="detail.status === ORDER_STATUS_CONFIRMED" class="muted list-note">{{ bt('orderStatusNotice') }}</p>
        </el-card>

        <!-- Order source and payments received outside the website -->
        <el-card v-if="staffOn" shadow="never">
          <offline-payments :order="detail" @changed="getList" />
        </el-card>

        <!-- Trip operations: progress, trip details, final confirmation, WhatsApp messages -->
        <el-card v-if="tripOn && TRIP_STATUSES.includes(Number(detail.status))" shadow="never">
          <order-trip-panel ref="tripPanelRef" :order="detail" @changed="onTripChanged" />
        </el-card>

        <el-card shadow="never">
          <template #header>
            <h3>{{ bt('bookingAccount') }}</h3>
          </template>
          <el-descriptions :column="2" border>
            <el-descriptions-item :label="bt('userId')">{{ detail.customerUserId }}</el-descriptions-item>
            <el-descriptions-item :label="bt('username')">{{ detail.customerUsername }}</el-descriptions-item>
            <el-descriptions-item :label="bt('email')">{{ detail.customerEmail }}</el-descriptions-item>
            <el-descriptions-item :label="bt('contact')">{{ detail.contactName }}</el-descriptions-item>
            <el-descriptions-item :label="bt('contactEmail')">{{ detail.contactEmail }}</el-descriptions-item>
            <el-descriptions-item :label="bt('phone')">
              <span>{{ detail.contactPhone || '-' }}</span>
              <el-link
                v-if="whatsappLink(detail.contactPhone)"
                class="ml-2"
                type="success"
                :href="whatsappLink(detail.contactPhone)"
                target="_blank"
                rel="noopener noreferrer"
              >
                {{ bt('openWhatsApp') }}
              </el-link>
            </el-descriptions-item>
            <el-descriptions-item :label="bt('address')" :span="2">
              {{
                compact([
                  detail.contactAddress,
                  detail.contactCity,
                  detail.contactRegion,
                  detail.contactPostalCode,
                  detail.contactCountry
                ])
              }}
            </el-descriptions-item>
            <el-descriptions-item v-if="detailPreferredContact" :label="bt('preferredContact')">
              <span data-testid="order-preferred-contact">{{ detailPreferredContact }}</span>
            </el-descriptions-item>
            <el-descriptions-item v-if="detailMessaging" :label="detailMessaging.label">
              <span data-testid="order-messaging-id">{{ detailMessaging.id }}</span>
              <el-link
                v-if="detailMessaging.link"
                class="ml-2"
                type="success"
                :href="detailMessaging.link"
                target="_blank"
                rel="noopener noreferrer"
              >
                {{ bt('openWhatsApp') }}
              </el-link>
            </el-descriptions-item>
          </el-descriptions>
        </el-card>

        <el-card shadow="never">
          <template #header>
            <h3>{{ bt('priceExtras') }}</h3>
          </template>
          <el-descriptions :column="4" border>
            <el-descriptions-item :label="bt('unit')">
              {{ formatMoney(detail.unitPrice, detail.currency) }}
            </el-descriptions-item>
            <el-descriptions-item :label="bt('tourAmount')">
              {{ formatMoney(detail.tourAmount, detail.currency) }}
            </el-descriptions-item>
            <el-descriptions-item :label="bt('extras')">
              {{ formatMoney(detail.extrasAmount, detail.currency) }}
            </el-descriptions-item>
            <el-descriptions-item :label="bt('totalAmount')">
              {{ formatMoney(detail.totalAmount, detail.currency) }}
            </el-descriptions-item>
          </el-descriptions>
          <el-table v-if="detail.extras?.length" :data="detail.extras" border class="mt-3">
            <el-table-column :label="bt('type')" min-width="150">
              <template #default="scope">{{ extraTypeLabel(scope.row) }}</template>
            </el-table-column>
            <el-table-column :label="bt('requestedDate')" width="150">
              <template #default="scope">
                <strong>{{ parseExtraDates(scope.row).requestedDate || '-' }}</strong>
              </template>
            </el-table-column>
            <el-table-column :label="bt('originalDate')" width="150">
              <template #default="scope">{{ parseExtraDates(scope.row).baseDate || '-' }}</template>
            </el-table-column>
            <el-table-column :label="bt('description')" prop="description" min-width="200" show-overflow-tooltip />
            <el-table-column :label="bt('amount')" width="120">
              <template #default="scope">{{ formatMoney(scope.row.amount, detail?.currency) }}</template>
            </el-table-column>
          </el-table>
        </el-card>

        <el-card v-loading="refundRefreshing" shadow="never">
          <template #header>
            <div class="detail-header">
              <h3>{{ bt('refundRecords') }}</h3>
              <div>
                <el-button
                  :loading="refundRefreshing"
                  :disabled="refundSubmitting"
                  icon="Refresh"
                  @click="refreshRefundDetail"
                >
                  {{ bt('refreshRefunds') }}
                </el-button>
                <el-button
                  v-if="canRefund(detail)"
                  v-hasPermi="['boxhilltravel_manager:order:refund']"
                  type="warning"
                  icon="RefreshLeft"
                  :disabled="refundOpening || refundSubmitting || detailRefundBalance.available <= 0"
                  @click="handleRefund(detail)"
                >
                  {{ bt('refundOrder') }}
                </el-button>
              </div>
            </div>
          </template>
          <el-descriptions :column="2" border>
            <el-descriptions-item :label="bt('paidAmount')">
              {{ formatMoney(detail.paidAmount, orderCurrency(detail)) }}
            </el-descriptions-item>
            <el-descriptions-item :label="bt('refundedAmount')">
              {{ formatMinorMoney(detailRefundBalance.refunded, detail) }}
            </el-descriptions-item>
            <el-descriptions-item :label="bt('pendingRefundAmount')">
              {{ formatMinorMoney(detailRefundBalance.pending, detail) }}
            </el-descriptions-item>
            <el-descriptions-item :label="bt('refundableAmount')">
              {{ formatMinorMoney(detailRefundBalance.available, detail) }}
            </el-descriptions-item>
            <el-descriptions-item :label="bt('paymentNo')">{{ detail.payment?.paymentNo || '-' }}</el-descriptions-item>
            <el-descriptions-item :label="bt('paidTime')">
              {{ parseTime(detail.payment?.paidTime) || '-' }}
            </el-descriptions-item>
            <el-descriptions-item :label="bt('stripeCheckoutSession')" :span="2">
              <span class="mono">{{ detail.payment?.stripeCheckoutSessionId || '-' }}</span>
            </el-descriptions-item>
            <el-descriptions-item :label="bt('stripePaymentIntent')" :span="2">
              <span class="mono">{{ detail.payment?.stripePaymentIntentId || '-' }}</span>
            </el-descriptions-item>
          </el-descriptions>
          <p class="muted">{{ bt('refundStatusNotice') }}</p>
          <el-table :data="detail.refunds || []" border>
            <el-table-column
              :label="bt('stripeRefundId')"
              prop="stripeRefundId"
              min-width="210"
              show-overflow-tooltip
            />
            <el-table-column :label="bt('refundAmount')" min-width="135">
              <template #default="scope">{{ formatMoney(scope.row.amount, scope.row.currency) }}</template>
            </el-table-column>
            <el-table-column :label="bt('status')" width="125">
              <template #default="scope">
                <el-tag :type="refundStatusTagType(scope.row.status)">{{ refundStatusLabel(scope.row.status) }}</el-tag>
              </template>
            </el-table-column>
            <el-table-column :label="bt('refundReason')" prop="reason" min-width="180" show-overflow-tooltip>
              <template #default="scope">{{ refundReasonLabel(scope.row.reason) }}</template>
            </el-table-column>
            <el-table-column :label="bt('refundProcessedBy')" min-width="140" show-overflow-tooltip>
              <template #default="scope">{{ scope.row.createByName || '-' }}</template>
            </el-table-column>
            <el-table-column :label="bt('created')" width="170">
              <template #default="scope">{{ parseTime(scope.row.createTime) }}</template>
            </el-table-column>
          </el-table>
        </el-card>

        <el-card shadow="never">
          <template #header>
            <h3>{{ bt('travellers') }}</h3>
          </template>
          <el-alert
            v-if="passportIssueCount > 0"
            type="warning"
            show-icon
            :closable="false"
            class="mb-3"
            :title="bt('passportCheckNotice', { count: passportIssueCount })"
          />
          <div class="traveller-layout">
            <div class="traveller-list">
              <button
                v-for="traveller in detail.travelers || []"
                :key="traveller.id"
                class="traveller-card"
                :class="{ active: selectedTraveler?.id === traveller.id }"
                @click="selectedTraveler = traveller"
              >
                <strong>{{ bt('travellerLabel', { no: traveller.travelerNo }) }} - {{ fullName(traveller) }}</strong>
                <div class="traveller-tags">
                  <el-tag v-if="traveller.primaryTraveler" size="small" type="primary">
                    {{ bt('primaryTraveller') }}
                  </el-tag>
                  <el-tag v-if="passportState(traveller) === 'missing'" size="small" type="danger">
                    {{ bt('passportMissing') }}
                  </el-tag>
                  <el-tag v-else-if="passportState(traveller) === 'expiresSoon'" size="small" type="warning">
                    {{ bt('passportExpiresSoon') }}
                  </el-tag>
                </div>
                <span>{{ compact([traveller.email, traveller.phone]) }}</span>
              </button>
            </div>
            <div v-if="selectedTraveler" class="traveller-detail">
              <div class="traveller-detail-actions">
                <el-button
                  v-hasPermi="['boxhilltravel_manager:order:edit']"
                  link
                  type="primary"
                  icon="Edit"
                  @click="handleOpenTravelerEdit(selectedTraveler)"
                >
                  {{ bt('editTraveller') }}
                </el-button>
              </div>
              <h4>{{ bt('basic') }}</h4>
              <el-descriptions :column="2" border>
                <el-descriptions-item :label="bt('name')">{{ fullName(selectedTraveler) }}</el-descriptions-item>
                <el-descriptions-item :label="bt('birthDate')">
                  {{ parseTime(selectedTraveler.dateOfBirth, '{y}-{m}-{d}') }}
                </el-descriptions-item>
                <el-descriptions-item :label="bt('nationality')">
                  {{ selectedTraveler.nationality }}
                </el-descriptions-item>
                <el-descriptions-item :label="bt('placeOfBirth')">
                  {{ selectedTraveler.placeOfBirth || '-' }}
                </el-descriptions-item>
              </el-descriptions>
              <h4>{{ bt('contact') }}</h4>
              <el-descriptions :column="2" border>
                <el-descriptions-item :label="bt('email')">{{ selectedTraveler.email || '-' }}</el-descriptions-item>
                <el-descriptions-item :label="bt('phone')">{{ selectedTraveler.phone || '-' }}</el-descriptions-item>
              </el-descriptions>
              <h4>{{ bt('passport') }}</h4>
              <el-descriptions :column="2" border>
                <el-descriptions-item :label="bt('passportNo')">
                  <template v-if="selectedTraveler.passportNumber">
                    <span class="mono">
                      {{
                        revealedPassports.has(selectedTraveler.id)
                          ? selectedTraveler.passportNumber
                          : maskPassport(selectedTraveler.passportNumber)
                      }}
                    </span>
                    <el-button
                      link
                      type="primary"
                      class="ml-2"
                      :icon="revealedPassports.has(selectedTraveler.id) ? 'Hide' : 'View'"
                      @click="togglePassport(selectedTraveler.id)"
                    >
                      {{ revealedPassports.has(selectedTraveler.id) ? bt('hidePassport') : bt('showPassport') }}
                    </el-button>
                  </template>
                  <span v-else>-</span>
                </el-descriptions-item>
                <el-descriptions-item :label="bt('expiry')">
                  <span>{{ parseTime(selectedTraveler.passportExpiryDate, '{y}-{m}-{d}') || '-' }}</span>
                  <el-tag v-if="passportState(selectedTraveler) === 'expiresSoon'" class="ml-2" size="small" type="warning">
                    {{ bt('passportExpiresSoon') }}
                  </el-tag>
                </el-descriptions-item>
              </el-descriptions>
              <h4>{{ bt('address') }}</h4>
              <el-descriptions :column="1" border>
                <el-descriptions-item :label="bt('address')">
                  {{
                    compact([
                      selectedTraveler.address,
                      selectedTraveler.city,
                      selectedTraveler.region,
                      selectedTraveler.postalCode,
                      selectedTraveler.country
                    ])
                  }}
                </el-descriptions-item>
              </el-descriptions>
            </div>
          </div>
        </el-card>

        <el-card v-if="checkPermi(['boxhilltravel_manager:order:edit'])" shadow="never">
          <template #header>
            <h3>{{ bt('staffRemark') }}</h3>
          </template>
          <el-input
            v-model="staffRemarkDraft"
            type="textarea"
            :rows="3"
            :placeholder="bt('staffRemarkPlaceholder')"
            maxlength="2000"
            show-word-limit
          />
          <div class="reply-panel-actions">
            <el-button type="primary" :loading="staffRemarkSaving" @click="handleSaveStaffRemark">{{ bt('saveStaffRemark') }}</el-button>
          </div>
        </el-card>

        <!-- Tailor-made orders: frozen cost sheet and "to book" list (staff with the cost permission) -->
        <el-card v-if="canSeeCost" shadow="never">
          <order-cost-booking ref="costBookingRef" :order-id="detail.id" :order-no="detail.orderNo" @saved="onBookingSaved" />
        </el-card>

        <!-- Supplier booking documents (hotel, vehicle, guide, restaurant, tickets, arrivals, welcome sign) -->
        <el-card v-if="tripOn && TRIP_STATUSES.includes(Number(detail.status))" shadow="never">
          <supplier-documents ref="supplierDocsRef" :order="detail" @changed="onDocsChanged" />
        </el-card>

        <el-card shadow="never">
          <template #header>
            <h3>{{ bt('orderHistory') }}</h3>
          </template>
          <el-timeline v-if="orderEvents.length">
            <el-timeline-item
              v-for="event in orderEvents"
              :key="event.id"
              :timestamp="parseTime(event.createTime) || ''"
            >
              <div>{{ eventSummary(event) }}</div>
              <div v-if="event.note" class="muted">{{ event.note }}</div>
              <div class="muted">{{ event.actorName || bt('system') }}</div>
            </el-timeline-item>
          </el-timeline>
          <p v-else class="muted">{{ bt('noHistoryYet') }}</p>
        </el-card>
      </div>
    </el-drawer>

    <el-dialog
      v-model="refundDialog.visible"
      :title="refundDialog.title"
      width="560px"
      append-to-body
      destroy-on-close
      :close-on-click-modal="!refundSubmitting"
      :close-on-press-escape="!refundSubmitting"
      :show-close="!refundSubmitting"
    >
      <template v-if="refundDetail">
        <el-descriptions :column="1" border>
          <el-descriptions-item :label="bt('orderNo')">{{ refundDetail.orderNo }}</el-descriptions-item>
          <el-descriptions-item :label="bt('paidAmount')">
            {{ formatMoney(refundDetail.paidAmount, orderCurrency(refundDetail)) }}
          </el-descriptions-item>
          <el-descriptions-item :label="bt('refundedAmount')">
            {{ formatMinorMoney(refundBalance.refunded, refundDetail) }}
          </el-descriptions-item>
          <el-descriptions-item :label="bt('pendingRefundAmount')">
            {{ formatMinorMoney(refundBalance.pending, refundDetail) }}
          </el-descriptions-item>
          <el-descriptions-item :label="bt('refundableAmount')">
            {{ formatMinorMoney(refundBalance.available, refundDetail) }}
          </el-descriptions-item>
        </el-descriptions>
        <el-form
          ref="refundFormRef"
          :model="refundForm"
          :rules="refundRules"
          :disabled="refundSubmitting"
          label-position="top"
          class="mt-3"
        >
          <el-form-item :label="bt('refundMode')">
            <el-radio-group v-model="refundMode">
              <el-radio value="full">{{ bt('fullRefund') }}</el-radio>
              <el-radio value="partial">{{ bt('partialRefund') }}</el-radio>
            </el-radio-group>
          </el-form-item>
          <el-form-item :label="bt('refundAmount')" prop="amount">
            <el-input v-model="refundForm.amount" inputmode="decimal" :readonly="refundMode === 'full'">
              <template #append>{{ orderCurrency(refundDetail) }}</template>
            </el-input>
          </el-form-item>
          <el-form-item :label="bt('refundReason')" prop="reason">
            <el-input v-model="refundForm.reason" type="textarea" :rows="3" maxlength="500" show-word-limit />
          </el-form-item>
        </el-form>
      </template>
      <template #footer>
        <el-button :disabled="refundSubmitting" @click="closeRefundDialog">{{ bt('cancel') }}</el-button>
        <el-button type="warning" :loading="refundSubmitting" @click="submitRefund">
          {{ bt('confirmRefundAction') }}
        </el-button>
      </template>
    </el-dialog>

    <el-dialog
      v-model="cancelDialog.visible"
      :title="cancelDialog.title"
      width="820px"
      append-to-body
      destroy-on-close
      :close-on-click-modal="!cancelSubmitting"
      :close-on-press-escape="!cancelSubmitting"
      :show-close="!cancelSubmitting"
    >
      <template v-if="cancelOrderDetail">
        <el-descriptions :column="2" border class="mb-3">
          <el-descriptions-item :label="bt('orderNo')">{{ cancelOrderDetail.orderNo }}</el-descriptions-item>
          <el-descriptions-item :label="bt('paidAmount')">
            {{ formatMoney(cancelOrderDetail.paidAmount, orderCurrency(cancelOrderDetail)) }}
          </el-descriptions-item>
        </el-descriptions>
        <el-form :disabled="cancelSubmitting" label-position="top">
          <el-form-item :label="bt('cancellationRequestDate')">
            <el-date-picker v-model="cancelQuoteForm.requestReceivedDate" value-format="YYYY-MM-DD" type="date" />
            <el-button class="ml-2" :loading="cancelPreviewLoading" @click="handlePreviewCancellation">
              {{ bt('previewCancellationCharge') }}
            </el-button>
          </el-form-item>
          <el-descriptions v-if="cancelQuote" :column="2" border class="mb-3">
            <el-descriptions-item :label="bt('daysBeforeDeparture')">{{ cancelQuote.daysBeforeDeparture }}</el-descriptions-item>
            <el-descriptions-item :label="bt('cancellationBandPercent')">{{ cancelQuote.bandPercent }}%</el-descriptions-item>
            <el-descriptions-item :label="bt('cancellationCharge')">
              {{ formatMoney(cancelQuote.totalCharge, orderCurrency(cancelOrderDetail)) }}
            </el-descriptions-item>
            <el-descriptions-item :label="bt('suggestedRefund')">
              {{ formatMoney(cancelQuote.suggestedRefund, orderCurrency(cancelOrderDetail)) }}
            </el-descriptions-item>
          </el-descriptions>
          <refund-calculator :order="cancelOrderDetail" :policy-code="cancelQuote?.appliedPolicyCode" @use="useCalculatedRefund" />
          <el-form-item :label="bt('cancellationReason')">
            <el-input v-model="cancelForm.reason" type="textarea" :rows="3" maxlength="500" show-word-limit />
          </el-form-item>
          <el-form-item :label="bt('refundAmount')">
            <el-input v-model="cancelForm.refundAmount" inputmode="decimal">
              <template #append>{{ orderCurrency(cancelOrderDetail) }}</template>
            </el-input>
          </el-form-item>
          <p class="muted">{{ bt('cancelRefundNotice') }}</p>
        </el-form>
      </template>
      <template #footer>
        <el-button :disabled="cancelSubmitting" @click="closeCancelDialog">{{ bt('close') }}</el-button>
        <el-button type="danger" :loading="cancelSubmitting" @click="submitCancel">
          {{ bt('cancelOrderAction') }}
        </el-button>
      </template>
    </el-dialog>

    <el-dialog
      v-model="travelerEditDialog.visible"
      :title="travelerEditDialog.title"
      width="640px"
      append-to-body
      destroy-on-close
      :close-on-click-modal="!travelerEditSubmitting"
      :close-on-press-escape="!travelerEditSubmitting"
      :show-close="!travelerEditSubmitting"
    >
      <el-form
        ref="travelerEditFormRef"
        :model="travelerEditForm"
        :rules="travelerEditRules"
        :disabled="travelerEditSubmitting"
        label-position="top"
      >
        <el-row :gutter="12">
          <el-col :span="8">
            <el-form-item :label="bt('title')" prop="title">
              <el-input v-model="travelerEditForm.title" maxlength="20" />
            </el-form-item>
          </el-col>
          <el-col :span="8">
            <el-form-item :label="bt('firstName')" prop="firstName">
              <el-input v-model="travelerEditForm.firstName" maxlength="100" />
            </el-form-item>
          </el-col>
          <el-col :span="8">
            <el-form-item :label="bt('lastName')" prop="lastName">
              <el-input v-model="travelerEditForm.lastName" maxlength="100" />
            </el-form-item>
          </el-col>
        </el-row>
        <el-row :gutter="12">
          <el-col :span="12">
            <el-form-item :label="bt('birthDate')" prop="dateOfBirth">
              <el-date-picker v-model="travelerEditForm.dateOfBirth" value-format="YYYY-MM-DD" type="date" class="w-full" />
            </el-form-item>
          </el-col>
          <el-col :span="12">
            <el-form-item :label="bt('nationality')" prop="nationality">
              <el-input v-model="travelerEditForm.nationality" maxlength="100" />
            </el-form-item>
          </el-col>
        </el-row>
        <el-row :gutter="12">
          <el-col :span="12">
            <el-form-item :label="bt('passportNo')" prop="passportNumber">
              <el-input v-model="travelerEditForm.passportNumber" maxlength="30" />
            </el-form-item>
          </el-col>
          <el-col :span="12">
            <el-form-item :label="bt('expiry')" prop="passportExpiryDate">
              <el-date-picker v-model="travelerEditForm.passportExpiryDate" value-format="YYYY-MM-DD" type="date" class="w-full" />
            </el-form-item>
          </el-col>
        </el-row>
        <el-row :gutter="12">
          <el-col :span="12">
            <el-form-item :label="bt('email')" prop="email">
              <el-input v-model="travelerEditForm.email" maxlength="100" />
            </el-form-item>
          </el-col>
          <el-col :span="12">
            <el-form-item :label="bt('phoneNumber')" prop="phone">
              <el-input v-model="travelerEditForm.phone" maxlength="30" />
            </el-form-item>
          </el-col>
        </el-row>
        <el-form-item :label="bt('address')" prop="address">
          <el-input v-model="travelerEditForm.address" maxlength="255" />
        </el-form-item>
        <el-row :gutter="12">
          <el-col :span="6">
            <el-form-item :label="bt('city')" prop="city">
              <el-input v-model="travelerEditForm.city" maxlength="100" />
            </el-form-item>
          </el-col>
          <el-col :span="6">
            <el-form-item :label="bt('region')" prop="region">
              <el-input v-model="travelerEditForm.region" maxlength="100" />
            </el-form-item>
          </el-col>
          <el-col :span="6">
            <el-form-item :label="bt('postalCode')" prop="postalCode">
              <el-input v-model="travelerEditForm.postalCode" maxlength="20" />
            </el-form-item>
          </el-col>
          <el-col :span="6">
            <el-form-item :label="bt('country')" prop="country">
              <el-input v-model="travelerEditForm.country" maxlength="100" />
            </el-form-item>
          </el-col>
        </el-row>
      </el-form>
      <template #footer>
        <el-button :disabled="travelerEditSubmitting" @click="closeTravelerEditDialog">{{ bt('cancel') }}</el-button>
        <el-button type="primary" :loading="travelerEditSubmitting" @click="submitTravelerEdit">
          {{ bt('save') }}
        </el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup name="Order" lang="ts">
import { activeFilterCount } from '@/components/BhtFilterPanel/activeFilters';
import type { FormRules, TagProps } from 'element-plus';
import { ElMessageBox } from 'element-plus';
import type {
  CancellationQuoteVO,
  OrderAmount,
  OrderEventVO,
  OrderQuery,
  OrderRefundForm,
  OrderTravelerVO,
  OrderVO,
  PaymentStatus,
  RefundStatus,
  StaffTravelerEditForm
} from '@/api/boxhilltravel_manager/order/types';
import {
  cancelOrder,
  confirmOrder,
  getOrder,
  listOrder,
  listOrderEvents,
  listOrderRefunds,
  markOrderCompleted,
  quoteCancellation,
  refundOrder,
  resendOrderConfirmation,
  updateOrderStaffRemark,
  updateOrderTraveler
} from '@/api/boxhilltravel_manager/order';
import { useLoading } from '@/hooks/async/useLoading';
import { useFormDialog } from '@/hooks/dialog/useFormDialog';
import { useDateRangeQuery } from '@/hooks/form/useDateRangeQuery';
import { useSearchReset } from '@/hooks/form/useSearchReset';
import { useSearchToggle } from '@/hooks/form/useSearchToggle';
import modal from '@/plugins/modal';
import { useDict } from '@/utils/dict';
import { parseTime } from '@/utils/ruoyi';
import { useBoxhillI18n } from '../useBoxhillI18n';
import { checkPermi } from '@/utils/permission';
import { download as requestDownload } from '@/utils/request';
import { queryInt, queryText, useRouteFilter } from '../useRouteFilter';
import {
  backFromTrip,
  extraTypeKey,
  fetchAllPages,
  markTraveledState,
  maskPassport,
  messagingContact,
  ORDER_STATUS_COMPLETED,
  ORDER_STATUS_CONFIRMED,
  ORDER_STATUS_PAID,
  parseExtraDates,
  passportExpiryState,
  preferredContactLabel,
  refundReasonKey,
  whatsappLink
} from './orderView';
import { getRefundBalance, minorToAmount, moneyToMinor, refundAmountError } from './refund';
import type { RefundResult } from '@/api/boxhilltravel_manager/order_ops/refundRule';
import OrderCostBooking from './components/OrderCostBooking.vue';
import OrderTripPanel from './components/OrderTripPanel.vue';
import SupplierDocuments from './components/SupplierDocuments.vue';
import CreateOrderDialog from './components/CreateOrderDialog.vue';
import OfflinePayments from './components/OfflinePayments.vue';
import { countOrdersBySource, staffOrderApiOn } from '@/api/boxhilltravel_manager/order_staff';
import { countBySource, sourceOf } from '@/api/boxhilltravel_manager/order_staff/rules';
import { ORDER_SOURCES, type OrderSource, type SourceCountVO } from '@/api/boxhilltravel_manager/order_staff/types';
import TripProgressStrip from './components/TripProgressStrip.vue';
import { listTripSummaries, tripApiOn } from '@/api/boxhilltravel_manager/order_trip';
import { PROGRESS_FILTERS, type ProgressFilter, TRIP_STATUSES, computeProgress, matchesProgressFilter, openChanges } from '@/api/boxhilltravel_manager/order_trip/tripProgress';
import type { OrderTripVO } from '@/api/boxhilltravel_manager/order_trip/types';
import { todayEastern } from '@/api/boxhilltravel_manager/order_ops/refundRule';
import { resourceMockOn } from '@/api/boxhilltravel_manager/resource/mock/flag';
import RefundCalculator from './components/RefundCalculator.vue';

const { bt } = useBoxhillI18n();
const { holidays_currency_unit } = toRefs<any>(useDict('holidays_currency_unit'));

/** The page opens on the Paid tab: the "All" tab hides abandoned checkouts per page, so its pages can be half empty. */
const DEFAULT_STATUS = ORDER_STATUS_PAID;
/** Paid + confirmed orders read for the "to mark as traveled" tab (no return-date filter in the API yet). */
const TO_MARK_SCAN_LIMIT = 2000;
const today = new Date();

const orderStatusOptions = computed(() => [
  { label: bt('pendingPayment'), value: 0 },
  { label: bt('paid'), value: ORDER_STATUS_PAID },
  { label: bt('confirmed'), value: ORDER_STATUS_CONFIRMED },
  { label: bt('completed'), value: ORDER_STATUS_COMPLETED },
  { label: bt('cancelled'), value: 4 },
  { label: bt('refunded'), value: 5 }
]);

const orderList = ref<OrderVO[]>([]);
const showAbandoned = ref(false);
const toMarkMode = ref(false);
const toMarkRows = ref<OrderVO[]>([]);
const toMarkPartial = ref(false);
const routeCustomer = ref(false);
const statusTab = computed<'all' | 'toMark' | number>(() =>
  toMarkMode.value ? 'toMark' : (queryParams.value.status ?? 'all')
);
/** Looking for a booking ref, customer or tour: then nothing is hidden, not even abandoned checkouts */
const textSearch = computed(() => Boolean(queryParams.value.orderNo?.trim() || queryParams.value.customerKeyword?.trim() || queryParams.value.tourName?.trim()));
const hidingAbandoned = computed(() => statusTab.value === 'all' && !showAbandoned.value && !textSearch.value);
const visibleOrderList = computed(() => {
  if (toMarkMode.value) {
    const start = (queryParams.value.pageNum - 1) * queryParams.value.pageSize;
    return toMarkRows.value.slice(start, start + queryParams.value.pageSize);
  }
  // The backend already excludes abandoned checkouts from orderList/total when hidingAbandoned is set.
  let rows = orderList.value;
  if (progressFilter.value && pageOnlyFilter) rows = rows.filter(o => matchesProgressFilter(progressFilter.value, tripSteps(o), tripChangeCount(o)));
  if (queryParams.value.orderSource && pageOnlyFilter) rows = rows.filter(o => sourceOf(o) === queryParams.value.orderSource);
  return rows;
});
const shownTotal = computed(() => (toMarkMode.value ? toMarkRows.value.length : total.value));
const revealedPassports = ref(new Set<string | number>());
const detail = ref<OrderVO>();
const selectedTraveler = ref<OrderTravelerVO>();
const detailVisible = ref(false);
const total = ref(0);
const queryFormRef = ref<ElFormInstance>();
const refundDetail = ref<OrderVO>();
const refundFormRef = ref<ElFormInstance>();
const refundForm = ref<OrderRefundForm>({ amount: '', reason: '' });
const refundMode = ref<'full' | 'partial'>('full');
const refundOpening = ref(false);
const refundSubmitting = ref(false);
const refundRefreshing = ref(false);
const {
  dialog: refundDialog,
  openDialog: openRefundDialog,
  closeDialog: closeRefundDialog
} = useFormDialog({
  form: refundForm,
  formRef: refundFormRef,
  initialFormData: { amount: '', reason: '' }
});
const refundFractionDigits = computed(() => currencyFractionDigits(orderCurrency(refundDetail.value)));
const refundBalance = computed(() => getRefundBalance(refundDetail.value, refundFractionDigits.value));
const detailRefundBalance = computed(() =>
  getRefundBalance(detail.value, currencyFractionDigits(orderCurrency(detail.value)))
);
const refundRules = computed<FormRules<OrderRefundForm>>(() => ({
  amount: [
    {
      validator: (_rule, value, callback) => {
        const error = refundAmountError(value, refundBalance.value.available, refundFractionDigits.value);
        callback(
          error
            ? new Error(
                bt(error, {
                  digits: refundFractionDigits.value,
                  amount: formatMinorMoney(refundBalance.value.available, refundDetail.value)
                })
              )
            : undefined
        );
      },
      trigger: 'blur'
    }
  ],
  reason: [
    {
      validator: (_rule, value, callback) =>
        callback(String(value || '').trim() ? undefined : new Error(bt('refundReasonRequired'))),
      trigger: 'blur'
    }
  ]
}));

// #134: confirm / resend confirmation
const confirmSubmitting = ref(false);
const resendSubmitting = ref(false);

// #134: staff cancel, with a cancellation-charge preview (#158)
const cancelOrderDetail = ref<OrderVO>();
/** Tailor-made cost sheet and to-book list on the order detail (cost permission only) */
const canSeeCost = checkPermi(['boxhilltravel_manager:resource:cost']);

/* Staff-created orders, order source, offline payments (see staffOrderApiOn) */
const staffOn = staffOrderApiOn();
const canCreateOrder = checkPermi(['boxhilltravel_manager:order:create']);
const createOpen = ref(false);
const sourceCountsFromApi = ref<SourceCountVO[]>([]);
/** With the mock the real list cannot be counted: count the loaded page */
const sourceCounts = computed(() => (resourceMockOn() ? countBySource(orderList.value) : sourceCountsFromApi.value).filter(c => c.count > 0));
const toggleSource = (source: OrderSource) => {
  queryParams.value.orderSource = queryParams.value.orderSource === source ? undefined : source;
  handleQuery();
};

/* Trip progress (columns, filter, detail panel); only once the trip API exists (see tripApiOn) */
const tripOn = tripApiOn();
const tripToday = todayEastern();
const tripSummaries = ref<Record<string, OrderTripVO>>({});
const progressFilter = ref<ProgressFilter>();
const tripPanelRef = ref<{ reload: () => Promise<void> }>();
/** The mock cannot filter the real order list: the filter is applied to the loaded page */
const pageOnlyFilter = resourceMockOn();
const tripT = (key: string, params?: Record<string, unknown>) => bt(key, params as Record<string, string | number>);
const tripSteps = (order: OrderVO) => computeProgress(order, tripSummaries.value[String(order.id)], tripToday, tripT);
const tripChangeCount = (order: OrderVO) => openChanges(tripSummaries.value[String(order.id)]?.details).length;
const refreshTripSummaries = async () => {
  if (!tripOn) return;
  const ids = orderList.value.filter(o => TRIP_STATUSES.includes(Number(o.status))).map(o => o.id);
  if (!ids.length) return;
  const rows = (await listTripSummaries(ids)).data || [];
  tripSummaries.value = { ...tripSummaries.value, ...Object.fromEntries(rows.map(r => [String(r.orderId), r])) };
};
const costBookingRef = ref<{ reload: () => Promise<void> }>();
const supplierDocsRef = ref<{ reload: () => Promise<void> }>();
const onBookingSaved = () => {
  tripPanelRef.value?.reload();
  supplierDocsRef.value?.reload();
  refreshTripSummaries();
};
const onTripChanged = () => {
  supplierDocsRef.value?.reload();
  refreshTripSummaries();
};
/** A document was sent or confirmed: the to-book list and the progress changed */
const onDocsChanged = () => {
  costBookingRef.value?.reload();
  tripPanelRef.value?.reload();
  refreshTripSummaries();
};
const cancelSubmitting = ref(false);
const cancelPreviewLoading = ref(false);
const cancelQuote = ref<CancellationQuoteVO>();
const cancelQuoteForm = ref<{ requestReceivedDate: string }>({ requestReceivedDate: '' });
const cancelForm = ref<{ reason: string; refundAmount: string }>({ reason: '', refundAmount: '' });
const { dialog: cancelDialog, openDialog: openCancelDialog, closeDialog: closeCancelDialog } = useFormDialog({
  form: cancelForm,
  initialFormData: { reason: '', refundAmount: '' }
});

// #134: staff traveller edit
const travelerEditFormRef = ref<ElFormInstance>();
const travelerEditSubmitting = ref(false);
const travelerEditOrderId = ref<string | number>();
const travelerEditTravelerId = ref<string | number>();
const travelerEditForm = ref<StaffTravelerEditForm>({
  firstName: '',
  lastName: '',
  dateOfBirth: '',
  nationality: '',
  passportNumber: '',
  passportExpiryDate: ''
});
const travelerEditRules: FormRules<StaffTravelerEditForm> = {
  firstName: [{ required: true, message: bt('fieldRequired'), trigger: 'blur' }],
  lastName: [{ required: true, message: bt('fieldRequired'), trigger: 'blur' }],
  dateOfBirth: [{ required: true, message: bt('fieldRequired'), trigger: 'change' }],
  nationality: [{ required: true, message: bt('fieldRequired'), trigger: 'blur' }],
  passportNumber: [{ required: true, message: bt('fieldRequired'), trigger: 'blur' }],
  passportExpiryDate: [{ required: true, message: bt('fieldRequired'), trigger: 'change' }]
};
const { dialog: travelerEditDialog, openDialog: openTravelerEditDialog, closeDialog: closeTravelerEditDialog } = useFormDialog({
  form: travelerEditForm,
  formRef: travelerEditFormRef,
  initialFormData: {
    firstName: '',
    lastName: '',
    dateOfBirth: '',
    nationality: '',
    passportNumber: '',
    passportExpiryDate: ''
  }
});

// #134: internal staff note
const staffRemarkDraft = ref('');
const staffRemarkSaving = ref(false);

// #134: order history
const orderEvents = ref<OrderEventVO[]>([]);
const { loading, withLoading } = useLoading(true);
const { showSearch } = useSearchToggle();
const { dateRange, applyDateRange, resetDateRange } = useDateRangeQuery('CreateTime');
const departureDateRange = ref<[string, string] | null>(null);
/** Merges the departure-date range (a plain query param, not nested under `params` like the
 * created-date range) into a query object. */
const withDepartureRange = <T extends Record<string, any>>(query: T): T => ({
  ...query,
  fromDepartureDate: departureDateRange.value?.[0],
  toDepartureDate: departureDateRange.value?.[1]
});

const queryParams = ref<OrderQuery>({
  pageNum: 1,
  pageSize: 10,
  orderNo: '',
  customerKeyword: '',
  tourName: '',
  status: DEFAULT_STATUS,
  params: {}
});

/** All orders of the given statuses that match the search form (every page of the API). */
const loadAllMatching = async (statuses: Array<number | undefined>, maxRows = TO_MARK_SCAN_LIMIT) => {
  const filters = applyDateRange({ ...queryParams.value, params: { ...queryParams.value.params } });
  const results = await Promise.all(
    statuses.map(status =>
      fetchAllPages<OrderVO>(
        async (pageNum, pageSize) => (await listOrder({ ...filters, status, pageNum, pageSize })).data,
        { maxRows }
      )
    )
  );
  return { rows: results.flatMap(result => result.rows), complete: results.every(result => result.complete) };
};

const getList = async () => {
  await withLoading(async () => {
    if (toMarkMode.value) {
      // Only the page changed: the rows are already loaded
      if (toMarkRows.value.length && queryParams.value.pageNum > 1) return;
      const { rows, complete } = await loadAllMatching([ORDER_STATUS_PAID, ORDER_STATUS_CONFIRMED]);
      toMarkRows.value = backFromTrip(rows, today);
      toMarkPartial.value = !complete;
      return;
    }
    const res = await listOrder(withDepartureRange(applyDateRange({ ...queryParams.value, excludeAbandoned: hidingAbandoned.value, tripProgress: progressFilter.value })));
    orderList.value = res.data?.rows || [];
    total.value = res.data?.total || 0;
    await refreshTripSummaries().catch(() => undefined);
    if (staffOn && !resourceMockOn()) {
      const query = withDepartureRange(applyDateRange({ ...queryParams.value, excludeAbandoned: hidingAbandoned.value, pageNum: undefined, pageSize: undefined, orderSource: undefined }));
      sourceCountsFromApi.value = (await countOrdersBySource(query).catch(() => null))?.data || [];
    }
  });
};

/** Row actions under "More" (refund, mark as traveled, confirm, cancel) that this order and this user allow */
const rowMoreActions = (order: OrderVO): string[] => {
  const actions: string[] = [];
  if (canRefund(order) && checkPermi(['boxhilltravel_manager:order:refund'])) actions.push('refund');
  if (markTraveledState(order, today) !== 'hidden' && checkPermi(['boxhilltravel_manager:order:edit'])) actions.push('markTraveled');
  if (canConfirm(order) && checkPermi(['boxhilltravel_manager:order:confirm'])) actions.push('confirm');
  if (canCancel(order) && checkPermi(['boxhilltravel_manager:order:cancel'])) actions.push('cancelOrder');
  return actions;
};
const handleRowMore = (command: string, order: OrderVO) => {
  if (command === 'confirm') handleConfirm(order);
  else if (command === 'cancelOrder') handleOpenCancel(order);
  else if (command === 'refund') handleRefund(order);
  else if (command === 'markTraveled') handleMarkCompleted(order);
};

/** Filters in use: the empty table then offers "Clear filters" */
const filtersInUse = computed(() => activeFilterCount(queryParams.value, ['status'], [dateRange.value, departureDateRange.value]) > 0);

const handleQuery = () => {
  queryParams.value.pageNum = 1;
  toMarkRows.value = [];
  getList();
};

/**
 * Search / Enter in the filter card. A booking ref, customer or tour typed there is looked for in every
 * status (the page opens on "Paid", so a cancelled or unpaid order would otherwise look missing).
 */
const searchFromFilters = () => {
  if (textSearch.value) {
    toMarkMode.value = false;
    queryParams.value.status = undefined;
  }
  handleQuery();
};

// Opened from a link: /order?status=1, ?orderNo=…, ?customerKeyword=<email> (customers page),
// or ?view=toMark (home page "back from trip" card). Without status the link shows all statuses.
useRouteFilter(query => {
  toMarkMode.value = queryText(query, 'view') === 'toMark';
  queryParams.value.status = toMarkMode.value ? undefined : queryInt(query, 'status');
  queryParams.value.orderNo = queryText(query, 'orderNo');
  queryParams.value.customerKeyword = queryText(query, 'customerKeyword');
  routeCustomer.value = Boolean(queryParams.value.customerKeyword);
  queryParams.value.pageNum = 1;
  toMarkRows.value = [];
  // ?id= (e.g. from Find anything in the top bar) also opens that order's details
  const id = queryText(query, 'id');
  if (id) nextTick(() => handleView({ id }));
}, getList);

const handleStatusTab = (value: string | number | boolean | undefined) => {
  toMarkMode.value = value === 'toMark';
  queryParams.value.status = value === 'all' || value === 'toMark' ? undefined : Number(value);
  handleQuery();
};

watch(showAbandoned, handleQuery);

const clearCustomerFilter = () => {
  queryParams.value.customerKeyword = '';
  routeCustomer.value = false;
  handleQuery();
};

const { resetQuery } = useSearchReset({
  queryFormRef,
  queryParams,
  pageNumKey: 'pageNum',
  resetExtras: () => {
    resetDateRange();
    departureDateRange.value = null;
    toMarkMode.value = false;
    routeCustomer.value = false;
    queryParams.value.status = DEFAULT_STATUS;
  },
  afterReset: handleQuery
});

const handleView = async (row: OrderVO | any) => {
  const res = await getOrder(row.id);
  detail.value = res.data;
  selectedTraveler.value = detail.value.travelers?.[0];
  revealedPassports.value = new Set();
  staffRemarkDraft.value = detail.value.staffRemark || '';
  orderEvents.value = [];
  detailVisible.value = true;
  loadOrderEvents(row.id);
};

const loadOrderEvents = async (id: string | number) => {
  const res = await listOrderEvents(id);
  orderEvents.value = res.data || [];
};

// #134: confirm / resend confirmation
const canConfirm = (order?: OrderVO) => order?.status === ORDER_STATUS_PAID;
const canResendConfirmation = (order?: OrderVO) => order?.status === ORDER_STATUS_CONFIRMED || order?.status === ORDER_STATUS_COMPLETED;

const handleConfirm = async (order: OrderVO) => {
  await modal.confirm(bt('confirmOrderConfirm', { orderNo: order.orderNo }));
  confirmSubmitting.value = true;
  try {
    await confirmOrder(order.id);
    modal.msgSuccess(bt('confirmOrderSuccess'));
    // `order` may be a list row without the nested travellers/extras/payment/refunds (when this
    // was triggered from the row "More" menu rather than the open detail drawer), so re-fetch
    // rather than merge a partial object into `detail`.
    if (detailVisible.value && detail.value?.id === order.id) {
      updateOpenDetail((await getOrder(order.id)).data);
      await loadOrderEvents(order.id);
    }
    await getList();
  } finally {
    confirmSubmitting.value = false;
  }
};

const handleResendConfirmation = async (order: OrderVO) => {
  resendSubmitting.value = true;
  try {
    await resendOrderConfirmation(order.id);
    modal.msgSuccess(bt('resendConfirmationSuccess'));
  } finally {
    resendSubmitting.value = false;
  }
};

// #134: staff cancel
const canCancel = (order?: OrderVO) => order != null && ![3, 4, 5].includes(Number(order.status));

const handleOpenCancel = (order: OrderVO) => {
  cancelOrderDetail.value = order;
  cancelQuote.value = undefined;
  cancelQuoteForm.value = { requestReceivedDate: parseTime(new Date(), '{y}-{m}-{d}') || '' };
  openCancelDialog(bt('cancelOrderAction'));
};

const handlePreviewCancellation = async () => {
  if (!cancelOrderDetail.value) return;
  cancelPreviewLoading.value = true;
  try {
    const res = await quoteCancellation(cancelOrderDetail.value.id, {
      cancellingTravelerCount: cancelOrderDetail.value.travelerCount,
      requestReceivedDate: cancelQuoteForm.value.requestReceivedDate || undefined
    });
    cancelQuote.value = res.data;
    cancelForm.value.refundAmount = String(res.data.suggestedRefund ?? '');
  } finally {
    cancelPreviewLoading.value = false;
  }
};

/** Refund calculator (2026-12-21 rule): fills the refund amount; staff still confirm below */
const calculatedRefund = ref<RefundResult>();
const useCalculatedRefund = (result: RefundResult) => {
  calculatedRefund.value = result;
  cancelForm.value.refundAmount = result.refund.toFixed(2);
  if (!cancelForm.value.reason.trim()) cancelForm.value.reason = bt('rfReasonText', { days: result.daysBefore, pct: result.percent });
};

const submitCancel = async () => {
  if (!cancelOrderDetail.value) return;
  if (!cancelForm.value.reason.trim()) {
    modal.msgWarning(bt('cancellationReasonRequired'));
    return;
  }
  // Staff confirm the refund in plain words before anything is sent
  await modal.confirm(
    bt('rfConfirm', {
      orderNo: cancelOrderDetail.value.orderNo,
      amount: formatMoney(cancelForm.value.refundAmount || 0, orderCurrency(cancelOrderDetail.value))
    })
  );
  cancelSubmitting.value = true;
  try {
    await cancelOrder(cancelOrderDetail.value.id, {
      reason: cancelForm.value.reason.trim(),
      refundAmount: cancelForm.value.refundAmount || undefined
    });
    modal.msgSuccess(bt('cancelOrderSuccess'));
    closeCancelDialog();
    const cancelledId = cancelOrderDetail.value.id;
    if (detailVisible.value && detail.value?.id === cancelledId) {
      updateOpenDetail((await getOrder(cancelledId)).data);
      await loadOrderEvents(cancelledId);
    }
    await getList();
  } finally {
    cancelSubmitting.value = false;
  }
};

// #134: staff traveller edit
const handleOpenTravelerEdit = (traveler: OrderTravelerVO) => {
  if (!detail.value) return;
  travelerEditOrderId.value = detail.value.id;
  travelerEditTravelerId.value = traveler.id;
  openTravelerEditDialog(bt('editTraveller'));
  travelerEditForm.value = {
    primaryTraveler: traveler.primaryTraveler,
    title: traveler.title,
    firstName: traveler.firstName,
    middleName: traveler.middleName,
    lastName: traveler.lastName,
    noMiddleName: traveler.noMiddleName,
    dateOfBirth: traveler.dateOfBirth || '',
    email: traveler.email,
    phone: traveler.phone,
    placeOfBirth: traveler.placeOfBirth,
    nationality: traveler.nationality || '',
    passportNumber: traveler.passportNumber || '',
    passportExpiryDate: traveler.passportExpiryDate || '',
    address: traveler.address,
    city: traveler.city,
    region: traveler.region,
    postalCode: traveler.postalCode,
    country: traveler.country
  };
};

const submitTravelerEdit = async () => {
  if (!travelerEditFormRef.value || !travelerEditOrderId.value || !travelerEditTravelerId.value) return;
  await travelerEditFormRef.value.validate();
  travelerEditSubmitting.value = true;
  try {
    await updateOrderTraveler(travelerEditOrderId.value, travelerEditTravelerId.value, travelerEditForm.value);
    modal.msgSuccess(bt('travellerSaved'));
    closeTravelerEditDialog();
    if (detail.value) {
      const res = await getOrder(detail.value.id);
      updateOpenDetail(res.data);
    }
    await loadOrderEvents(travelerEditOrderId.value);
  } finally {
    travelerEditSubmitting.value = false;
  }
};

// #134: internal staff note
const handleSaveStaffRemark = async () => {
  if (!detail.value) return;
  staffRemarkSaving.value = true;
  try {
    await updateOrderStaffRemark(detail.value.id, staffRemarkDraft.value);
    detail.value.staffRemark = staffRemarkDraft.value;
    modal.msgSuccess(bt('saveStaffRemarkSuccess'));
  } finally {
    staffRemarkSaving.value = false;
  }
};

// #134: order history
const eventSummary = (event: OrderEventVO) => {
  if (event.eventType === 'TRAVELER_EDITED') return bt('eventTravelerEdited');
  if (event.statusFrom != null && event.statusTo != null) {
    return bt('eventStatusChange', { from: orderStatusLabel(event.statusFrom), to: orderStatusLabel(event.statusTo) });
  }
  return event.eventType;
};

const customerName = (order: OrderVO) => order.contactName || order.customerUsername || '-';

const contactPreferenceHint = (order: OrderVO) => {
  const preferred = preferredContactLabel(order, bt);
  return preferred ? bt('prefersContact', { method: preferred }) : '';
};

const customerLines = (order: OrderVO) => {
  const messaging = messagingContact(order, bt);
  return [
    order.contactName,
    order.contactEmail,
    order.customerEmail && order.customerEmail !== order.contactEmail ? order.customerEmail : undefined,
    order.customerUsername ? `${bt('username')}: ${order.customerUsername}` : undefined,
    order.contactPhone,
    messaging ? `${messaging.label}: ${messaging.id}` : undefined,
    contactPreferenceHint(order) || undefined
  ].filter((line): line is string => Boolean(line));
};

/** Small icon next to the customer name when they would rather not be emailed (holidays#78). */
const contactPreferenceIcon = (order: OrderVO) => {
  const method = String(order.contactPreferredMethod || '').toUpperCase();
  if (!method || method === 'EMAIL') return '';
  return method === 'PHONE' ? 'Phone' : 'ChatDotRound';
};

const detailPreferredContact = computed(() => (detail.value ? preferredContactLabel(detail.value, bt) : ''));
const detailMessaging = computed(() => (detail.value ? messagingContact(detail.value, bt) : undefined));

const togglePassport = (id: string | number) => {
  const next = new Set(revealedPassports.value);
  if (next.has(id)) next.delete(id);
  else next.add(id);
  revealedPassports.value = next;
};

const passportState = (traveller: OrderTravelerVO) =>
  passportExpiryState(traveller.passportExpiryDate, detail.value?.returnDate, detail.value?.departureDate);

const passportIssueCount = computed(
  () =>
    (detail.value?.travelers || []).filter(traveller => {
      const state = passportState(traveller);
      return state === 'missing' || state === 'expiresSoon';
    }).length
);

const extraTypeLabel = (extra: { extraType?: string; title?: string }) => {
  const key = extraTypeKey(extra.extraType);
  return key ? bt(key) : extra.title || extra.extraType || '-';
};

/**
 * Export list: this used to page through every matching order in the browser and build a CSV
 * client-side off of the `:list` permission alone. It's now a dedicated backend endpoint, gated by
 * its own `boxhilltravel_manager:order:export` permission, so viewing orders and bulk-exporting
 * customer PII (email, phone, contact details) can be granted separately to staff.
 */
const handleExport = () => {
  requestDownload(
    'boxhilltravel_manager/order/export',
    withDepartureRange(applyDateRange(queryParams.value)),
    `orders_${parseTime(new Date(), '{y}{m}{d}_{h}{i}')}.xlsx`
  );
};

const fetchOrderWithRefunds = async (id: string | number): Promise<OrderVO> => {
  const [orderResponse, refundsResponse] = await Promise.all([getOrder(id), listOrderRefunds(id)]);
  return { ...orderResponse.data, refunds: refundsResponse.data || [] };
};

const updateOpenDetail = (order: OrderVO) => {
  if (!detailVisible.value || detail.value?.id !== order.id) return;
  const travelerId = selectedTraveler.value?.id;
  detail.value = order;
  selectedTraveler.value = order.travelers?.find(item => item.id === travelerId) || order.travelers?.[0];
};

const refreshRefundDetail = async () => {
  if (!detail.value || refundRefreshing.value) return;
  refundRefreshing.value = true;
  try {
    updateOpenDetail(await fetchOrderWithRefunds(detail.value.id));
  } finally {
    refundRefreshing.value = false;
  }
};

const canRefund = (order: OrderVO) =>
  order.status !== 5 && Number(order.paidAmount) > Number(order.refundedAmount || 0);

const handleRefund = async (row: OrderVO) => {
  if (refundOpening.value || refundSubmitting.value) return;
  refundOpening.value = true;
  try {
    const order = await fetchOrderWithRefunds(row.id);
    updateOpenDetail(order);
    refundDetail.value = order;
    if (!order.payment?.stripePaymentIntentId) {
      modal.msgWarning(bt('refundPaymentMissing'));
      return;
    }
    if (!canRefund(order) || refundBalance.value.available <= 0 || !orderCurrency(order)) {
      modal.msgWarning(bt('refundUnavailable'));
      return;
    }
    openRefundDialog(bt('refundOrder'));
    refundMode.value = 'full';
    refundForm.value.amount = minorToAmount(refundBalance.value.available, refundFractionDigits.value);
  } finally {
    refundOpening.value = false;
  }
};

watch(refundMode, mode => {
  refundForm.value.amount =
    mode === 'full' ? minorToAmount(refundBalance.value.available, refundFractionDigits.value) : '';
  refundFormRef.value?.clearValidate('amount');
});

const submitRefund = async () => {
  if (refundSubmitting.value || !refundDetail.value) return;
  const valid = await refundFormRef.value?.validate().catch(() => false);
  if (!valid || refundSubmitting.value || !refundDialog.visible) return;
  refundSubmitting.value = true;
  try {
    // Refresh the balance before confirming, in case another manager has requested a refund.
    const order = await fetchOrderWithRefunds(refundDetail.value.id);
    refundDetail.value = order;
    updateOpenDetail(order);
    if (!canRefund(order) || !order.payment?.stripePaymentIntentId || !orderCurrency(order)) {
      modal.msgWarning(bt('refundUnavailable'));
      return;
    }
    if (!(await refundFormRef.value.validate().catch(() => false))) return;
    const confirmed = await modal
      .confirm(
        bt('confirmRefund', {
          orderNo: order.orderNo,
          amount: formatMoney(refundForm.value.amount, orderCurrency(order))
        })
      )
      .then(
        () => true,
        () => false
      );
    if (!confirmed) return;
    const response = await refundOrder(order.id, {
      amount: minorToAmount(
        moneyToMinor(refundForm.value.amount, refundFractionDigits.value),
        refundFractionDigits.value
      ),
      reason: refundForm.value.reason.trim()
    });
    if (response.data) {
      const updatedOrder = {
        ...order,
        refunds: [response.data, ...(order.refunds || []).filter(item => item.id !== response.data.id)]
      };
      refundDetail.value = updatedOrder;
      updateOpenDetail(updatedOrder);
    }
    closeRefundDialog();
    modal.msgSuccess(bt('refundSubmitted'));
    await Promise.allSettled([
      getList(),
      fetchOrderWithRefunds(order.id).then(updated => {
        refundDetail.value = updated;
        updateOpenDetail(updated);
      })
    ]);
  } finally {
    refundSubmitting.value = false;
  }
};

const handleMarkCompleted = async (row: OrderVO) => {
  const state = markTraveledState(row, today);
  if (state === 'hidden') return;
  if (state === 'noDate') {
    // No return date to check against: make the user stop and read before an action that cannot be undone
    await ElMessageBox.confirm(bt('confirmMarkTraveledNoDate', { orderNo: row.orderNo }), bt('markTraveled'), {
      type: 'warning',
      confirmButtonText: bt('markTraveledAnyway'),
      cancelButtonText: bt('cancel'),
      confirmButtonClass: 'el-button--danger'
    });
  } else {
    await modal.confirm(
      bt('confirmMarkTraveledDated', {
        orderNo: row.orderNo,
        date: parseTime(row.returnDate, '{y}-{m}-{d}')
      })
    );
  }
  await markOrderCompleted(row.id);
  modal.msgSuccess(bt('markedAsTraveled'));
  toMarkRows.value = toMarkRows.value.filter(order => order.id !== row.id);
  if (!toMarkMode.value) await getList();
  if (detailVisible.value && detail.value?.id === row.id) {
    const res = await getOrder(row.id);
    detail.value = res.data;
    selectedTraveler.value = detail.value.travelers?.[0];
  }
};

const orderStatusLabel = (status?: number) =>
  orderStatusOptions.value.find(item => item.value === status)?.label || '-';

const statusTagType = (status?: number): TagProps['type'] => {
  if (status === 0) return 'warning';
  if (status === ORDER_STATUS_CONFIRMED) return 'primary';
  if (status === ORDER_STATUS_PAID || status === ORDER_STATUS_COMPLETED) return 'success';
  if (status === 4 || status === 5) return 'info';
  return undefined;
};

const resolveCurrencyCode = (currency?: string) => {
  const dictLabel = holidays_currency_unit.value?.find(
    (item: DictDataOption) => String(item.value) === String(currency)
  )?.label;
  const code = String(dictLabel || currency || '')
    .trim()
    .toUpperCase();
  return /^[A-Z]{3}$/.test(code) ? code : '';
};

const orderCurrency = (order?: OrderVO) => resolveCurrencyCode(order?.payment?.currency || order?.currency);

const currencyFractionDigits = (currency: string) =>
  currency
    ? new Intl.NumberFormat('en-AU', { style: 'currency', currency }).resolvedOptions().maximumFractionDigits
    : 2;

const formatMinorMoney = (amount: number, order?: OrderVO) => {
  const currency = orderCurrency(order);
  return formatMoney(minorToAmount(amount, currencyFractionDigits(currency)), currency);
};

const formatMoney = (amount?: OrderAmount, currency?: string) => {
  const code = resolveCurrencyCode(currency);
  if (!code) return `${amount ?? '-'} ${currency || ''}`.trim();
  return new Intl.NumberFormat('en-AU', {
    style: 'currency',
    currency: code
  }).format(Number(amount || 0));
};

const paymentStatusLabel = (status?: PaymentStatus) => {
  const keys: Record<PaymentStatus, string> = {
    PENDING: 'pendingPayment',
    CHECKOUT_CREATED: 'pendingPayment',
    PROCESSING: 'paymentProcessing',
    PAID: 'paid',
    PAYMENT_FAILED: 'paymentFailed',
    EXPIRED: 'paymentExpired',
    PARTIALLY_REFUNDED: 'partiallyRefunded',
    REFUNDED: 'refunded'
  };
  return status ? (keys[status] ? bt(keys[status]) : status) : '-';
};

const refundStatusLabel = (status: RefundStatus) => {
  const keys: Record<RefundStatus, string> = {
    PENDING: 'refundPending',
    SUCCEEDED: 'refundSucceeded',
    FAILED: 'refundFailed',
    CANCELED: 'refundCanceled'
  };
  return keys[status] ? bt(keys[status]) : status;
};

const refundReasonLabel = (reason?: string) => {
  const key = refundReasonKey(reason);
  return key ? bt(key) : reason || '-';
};

const refundStatusTagType = (status: RefundStatus): TagProps['type'] => {
  if (status === 'SUCCEEDED') return 'success';
  if (status === 'FAILED') return 'danger';
  return status === 'CANCELED' ? 'info' : 'warning';
};

const compact = (values: Array<string | undefined>) => values.filter(Boolean).join(' / ') || '-';

const fullName = (traveller: OrderTravelerVO) => {
  return compact([traveller.title, traveller.firstName, traveller.middleName, traveller.lastName]).replaceAll(
    ' / ',
    ' '
  );
};

onMounted(() => {
  getList();
});
</script>

<style scoped>
.muted {
  color: var(--el-text-color-secondary);
  font-size: 12px;
}

.order-detail {
  display: grid;
  gap: 16px;
}

.detail-header {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 16px;
}

.detail-header h3 {
  margin: 0;
  font-size: 18px;
}

.detail-header p {
  margin: 4px 0 0;
  color: var(--el-text-color-secondary);
}

.detail-header-actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: flex-end;
  gap: 10px;
}

.traveller-detail-actions {
  display: flex;
  justify-content: flex-end;
  margin-bottom: 8px;
}

.reply-panel-actions {
  display: flex;
  justify-content: flex-end;
  margin-top: 8px;
}

.traveller-layout {
  display: grid;
  grid-template-columns: 300px minmax(0, 1fr);
  gap: 16px;
}

.traveller-list {
  display: grid;
  gap: 10px;
  align-content: start;
}

.traveller-card {
  border: 1px solid var(--el-border-color);
  border-radius: 8px;
  background: var(--el-bg-color);
  color: var(--el-text-color-primary);
  padding: 12px;
  text-align: left;
  display: grid;
  gap: 6px;
  cursor: pointer;
}

.traveller-card.active {
  border-color: var(--el-color-primary);
  /* utils/theme.ts writes primary-light-N as light shades even in dark mode */
  background: color-mix(in srgb, var(--el-color-primary) 12%, var(--el-bg-color));
}

.traveller-tags {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}

.traveller-card span {
  color: var(--el-text-color-secondary);
  font-size: 12px;
}

.traveller-detail {
  display: grid;
  gap: 12px;
}

.traveller-detail h4 {
  margin: 8px 0 0;
}

.mt-3 {
  margin-top: 12px;
}

.mb-3 {
  margin-bottom: 12px;
}

.ml-2 {
  margin-left: 8px;
}

.status-bar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 12px;
}

.source-counts {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 6px;
  margin-bottom: 10px;
}

.trip-filter {
  width: 200px;
}

.status-tabs {
  flex-wrap: wrap;
}

.cell-line {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.customer-cell {
  min-width: 0;
}

.customer-name-line {
  display: flex;
  align-items: center;
  gap: 4px;
  min-width: 0;
}

.customer-name-line .bht-cell-main {
  min-width: 0;
}

.contact-pref-icon {
  flex: none;
  color: var(--el-color-success);
  font-size: 14px;
}

.phone-link.cell-line {
  display: block;
}

.data-table :deep(.amount-col .cell) {
  white-space: nowrap;
}

.zero-amount {
  color: var(--el-text-color-secondary);
}

.list-note {
  margin: 0 0 12px;
}

.phone-link {
  color: var(--el-color-success);
  text-decoration: none;
}

.phone-link:hover {
  text-decoration: underline;
}

.mono {
  font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
  word-break: break-all;
}

.remark-text {
  white-space: pre-wrap;
}

@media (max-width: 1100px) {
  .traveller-layout {
    grid-template-columns: 1fr;
  }
}
</style>
