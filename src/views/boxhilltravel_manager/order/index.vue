<template>
  <div class="p-2 page-shell boxhilltravel_manager-order-page">
    <bht-filter-panel ref="queryFormRef" v-model:show="showSearch" :model="queryParams" :ignore-keys="['status']" :extra="[dateRange]" @search="searchFromFilters" @reset="resetQuery">
      <el-form-item :label="bt('orderNo')" prop="orderNo">
        <el-input v-model="queryParams.orderNo" :placeholder="bt('orderNo')" clearable />
      </el-form-item>
      <el-form-item :label="bt('customer')" prop="customerKeyword">
        <el-input
          v-model="queryParams.customerKeyword"
          :placeholder="bt('emailUsername')"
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
    </bht-filter-panel>

    <el-card shadow="hover" class="table-panel">
      <template #header>
        <div class="toolbar-shell">
          <div class="table-heading">
            <h3>{{ bt('orders') }}</h3>
          </div>
          <div class="toolbar-actions">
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
      </div>
      <p v-if="hiddenAbandonedCount > 0" class="muted list-note">
        {{ bt('hiddenAbandoned', { count: hiddenAbandonedCount }) }}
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
        <el-table-column :label="bt('customer')" min-width="205">
          <template #default="scope">
            <el-tooltip placement="top" :show-after="300">
              <template #content>
                <div v-for="line in customerLines(scope.row as OrderVO)" :key="line">{{ line }}</div>
              </template>
              <div class="customer-cell">
                <div class="bht-cell-main cell-line">{{ customerName(scope.row as OrderVO) }}</div>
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
                  </el-dropdown-menu>
                </template>
              </el-dropdown>
            </div>
          </template>
        </el-table-column>
      </el-table>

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
              <el-tag :type="statusTagType(detail.status)">{{ orderStatusLabel(detail.status) }}</el-tag>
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
                  icon="Calculator"
                  :disabled="refundOpening || refundSubmitting"
                  @click="openCancellationDialog(detail)"
                >
                  {{ bt('cancellationCalculator') }}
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
      v-model="cancellationDialogVisible"
      :title="bt('cancellationCalculator')"
      width="640px"
      append-to-body
      destroy-on-close
    >
      <template v-if="cancellationOrder">
        <el-descriptions :column="2" border class="mb-3">
          <el-descriptions-item :label="bt('orderNo')">{{ cancellationOrder.orderNo }}</el-descriptions-item>
          <el-descriptions-item :label="bt('departureDate')">
            {{ parseTime(cancellationOrder.departureDate, '{y}-{m}-{d}') }}
          </el-descriptions-item>
          <el-descriptions-item :label="bt('travellers')">{{ cancellationOrder.travelerCount }}</el-descriptions-item>
          <el-descriptions-item :label="bt('paidAmount')">
            {{ formatMoney(cancellationOrder.paidAmount, orderCurrency(cancellationOrder)) }}
          </el-descriptions-item>
        </el-descriptions>
        <el-form label-position="top">
          <el-form-item :label="bt('cancellingTravelerCount')">
            <el-input-number
              v-model="cancellationForm.cancellingTravelerCount"
              :min="1"
              :max="cancellationOrder.travelerCount || 1"
            />
          </el-form-item>
          <el-form-item :label="bt('requestReceivedDate')">
            <el-date-picker
              v-model="cancellationForm.requestReceivedDate"
              type="date"
              value-format="YYYY-MM-DD"
              :placeholder="bt('requestReceivedDateDefault')"
            />
          </el-form-item>
          <el-form-item :label="bt('nonRefundableItems')">
            <div v-for="(item, index) in cancellationForm.nonRefundableItems" :key="index" class="non-refundable-row">
              <el-input v-model="item.label" :placeholder="bt('nonRefundableLabelPlaceholder')" />
              <el-input v-model="item.amount" inputmode="decimal" :placeholder="bt('amount')">
                <template #append>{{ orderCurrency(cancellationOrder) }}</template>
              </el-input>
              <el-button link type="danger" icon="Delete" @click="removeNonRefundableItem(index)" />
            </div>
            <el-button link type="primary" icon="Plus" @click="addNonRefundableItem">
              {{ bt('addNonRefundableItem') }}
            </el-button>
          </el-form-item>
        </el-form>
        <el-button type="primary" :loading="cancellationCalculating" @click="calculateCancellation">
          {{ bt('calculate') }}
        </el-button>

        <el-descriptions v-if="cancellationResult" :column="2" border class="mt-3">
          <el-descriptions-item :label="bt('daysBeforeDeparture')">
            {{ cancellationResult.daysBeforeDeparture }}
          </el-descriptions-item>
          <el-descriptions-item :label="bt('bandPercent')">{{ cancellationResult.bandPercent }}%</el-descriptions-item>
          <el-descriptions-item :label="bt('chargeBase')">
            {{ formatMoney(cancellationResult.chargeBase, orderCurrency(cancellationOrder)) }}
          </el-descriptions-item>
          <el-descriptions-item :label="bt('bandCharge')">
            {{ formatMoney(cancellationResult.bandCharge, orderCurrency(cancellationOrder)) }}
          </el-descriptions-item>
          <el-descriptions-item :label="bt('nonRefundableTotal')">
            {{ formatMoney(cancellationResult.nonRefundableTotal, orderCurrency(cancellationOrder)) }}
          </el-descriptions-item>
          <el-descriptions-item :label="bt('totalCharge')">
            {{ formatMoney(cancellationResult.totalCharge, orderCurrency(cancellationOrder)) }}
            <el-tag v-if="cancellationResult.capApplied" size="small" type="warning" class="ml-2">
              {{ bt('capApplied') }}
            </el-tag>
          </el-descriptions-item>
          <el-descriptions-item :label="bt('suggestedRefund')" :span="2">
            <strong>{{ formatMoney(cancellationResult.suggestedRefund, orderCurrency(cancellationOrder)) }}</strong>
          </el-descriptions-item>
        </el-descriptions>
        <el-alert
          v-if="cancellationResult"
          type="info"
          :closable="false"
          show-icon
          class="mt-3"
          :title="bt('cancellationApproximationNotice')"
        />
      </template>
      <template #footer>
        <el-button @click="closeCancellationDialog">{{ bt('cancel') }}</el-button>
        <el-button
          v-if="cancellationResult"
          v-hasPermi="['boxhilltravel_manager:order:refund']"
          type="warning"
          @click="useCancellationResultForRefund"
        >
          {{ bt('useForRefund') }}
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
  CancellationQuoteForm,
  CancellationQuoteVO,
  OrderAmount,
  OrderQuery,
  OrderRefundForm,
  OrderTravelerVO,
  OrderVO,
  PaymentStatus,
  RefundStatus
} from '@/api/boxhilltravel_manager/order/types';
import {
  getOrder,
  listOrder,
  listOrderRefunds,
  markOrderCompleted,
  quoteCancellation,
  refundOrder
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
  isAbandonedCheckout,
  markTraveledState,
  maskPassport,
  ORDER_STATUS_COMPLETED,
  ORDER_STATUS_CONFIRMED,
  ORDER_STATUS_PAID,
  parseExtraDates,
  passportExpiryState,
  refundReasonKey,
  whatsappLink
} from './orderView';
import { getRefundBalance, minorToAmount, moneyToMinor, refundAmountError } from './refund';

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
  return hidingAbandoned.value ? orderList.value.filter(order => !isAbandonedCheckout(order)) : orderList.value;
});
const hiddenAbandonedCount = computed(() =>
  toMarkMode.value ? 0 : orderList.value.length - visibleOrderList.value.length
);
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
const { loading, withLoading } = useLoading(true);
const { showSearch } = useSearchToggle();
const { dateRange, applyDateRange, resetDateRange } = useDateRangeQuery('CreateTime');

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
    const res = await listOrder(applyDateRange(queryParams.value));
    orderList.value = res.data?.rows || [];
    total.value = res.data?.total || 0;
  });
};

/** Row actions under "More" (refund, mark as traveled) that this order and this user allow */
const rowMoreActions = (order: OrderVO): string[] => {
  const actions: string[] = [];
  if (canRefund(order) && checkPermi(['boxhilltravel_manager:order:refund'])) actions.push('refund');
  if (markTraveledState(order, today) !== 'hidden' && checkPermi(['boxhilltravel_manager:order:edit'])) actions.push('markTraveled');
  return actions;
};
const handleRowMore = (command: string, order: OrderVO) => {
  if (command === 'refund') handleRefund(order);
  else if (command === 'markTraveled') handleMarkCompleted(order);
};

/** Filters in use: the empty table then offers "Clear filters" */
const filtersInUse = computed(() => activeFilterCount(queryParams.value, ['status'], [dateRange.value]) > 0);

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
  detailVisible.value = true;
};

const customerName = (order: OrderVO) => order.contactName || order.customerUsername || '-';

const customerLines = (order: OrderVO) =>
  [
    order.contactName,
    order.contactEmail,
    order.customerEmail && order.customerEmail !== order.contactEmail ? order.customerEmail : undefined,
    order.customerUsername ? `${bt('username')}: ${order.customerUsername}` : undefined,
    order.contactPhone
  ].filter((line): line is string => Boolean(line));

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
    applyDateRange(queryParams.value),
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

const cancellationDialogVisible = ref(false);
const cancellationOrder = ref<OrderVO>();
const cancellationCalculating = ref(false);
const cancellationForm = ref<CancellationQuoteForm>({
  cancellingTravelerCount: 1,
  requestReceivedDate: '',
  nonRefundableItems: []
});
const cancellationResult = ref<CancellationQuoteVO>();

const openCancellationDialog = (row: OrderVO) => {
  cancellationOrder.value = row;
  cancellationResult.value = undefined;
  cancellationForm.value = {
    cancellingTravelerCount: row.travelerCount || 1,
    requestReceivedDate: '',
    nonRefundableItems: []
  };
  cancellationDialogVisible.value = true;
};

const closeCancellationDialog = () => {
  cancellationDialogVisible.value = false;
};

const addNonRefundableItem = () => {
  cancellationForm.value.nonRefundableItems.push({ label: '', amount: '' });
};

const removeNonRefundableItem = (index: number) => {
  cancellationForm.value.nonRefundableItems.splice(index, 1);
};

const calculateCancellation = async () => {
  if (!cancellationOrder.value || cancellationCalculating.value) return;
  cancellationCalculating.value = true;
  try {
    const nonRefundableItems = cancellationForm.value.nonRefundableItems.filter(
      item => item.amount && Number(item.amount) > 0
    );
    const response = await quoteCancellation(cancellationOrder.value.id, {
      cancellingTravelerCount: cancellationForm.value.cancellingTravelerCount,
      requestReceivedDate: cancellationForm.value.requestReceivedDate || undefined,
      nonRefundableItems
    });
    cancellationResult.value = response.data;
  } finally {
    cancellationCalculating.value = false;
  }
};

const useCancellationResultForRefund = async () => {
  if (!cancellationResult.value || !cancellationOrder.value) return;
  const order = cancellationOrder.value;
  const result = cancellationResult.value;
  closeCancellationDialog();
  await handleRefund(order);
  if (!refundDialog.visible) return;
  refundMode.value = 'partial';
  // The refundMode watcher clears the amount on the next tick; wait for it before setting ours.
  await nextTick();
  refundForm.value.amount = String(result.suggestedRefund);
  refundForm.value.reason = bt('cancellationReasonTemplate', {
    policy: result.appliedPolicyCode,
    days: result.daysBeforeDeparture,
    percent: result.bandPercent
  });
  refundFormRef.value?.clearValidate();
};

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

.non-refundable-row {
  display: flex;
  gap: 8px;
  align-items: center;
  margin-bottom: 8px;
}

.non-refundable-row .el-input:first-child {
  flex: 1;
}

.non-refundable-row .el-input:nth-child(2) {
  flex: 1;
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
