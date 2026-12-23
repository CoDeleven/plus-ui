<template>
  <div class="p-2 page-shell boxhilltravel_manager-tour-page">
    <bht-filter-panel ref="queryFormRef" v-model:show="showSearch" v-model:show-more="showMoreFilters" :model="queryParams" :more-keys="['travelStyle', 'serviceLevel', 'physicalRating', 'tripType']" @search="handleQuery" @reset="resetQuery">
      <el-form-item :label="bt('tourCode')" prop="code">
        <el-input v-model="queryParams.code" :placeholder="bt('searchCodePlaceholder')" clearable />
      </el-form-item>
      <el-form-item :label="bt('tourName')" prop="name">
        <el-input v-model="queryParams.name" :placeholder="bt('searchNamePlaceholder')" clearable />
      </el-form-item>
      <el-form-item :label="bt('publishStatus')" prop="status">
        <el-select v-model="queryParams.status" :placeholder="bt('anyStatus')" clearable @change="handleQuery">
          <el-option :label="bt('published')" :value="statusActiveValue" />
          <el-option :label="bt('unpublished')" :value="statusInactiveValue" />
        </el-select>
      </el-form-item>
      <el-form-item :label="bt('wpWebsiteShort')" prop="placement">
        <el-select v-model="queryParams.placement" :placeholder="bt('wpFilterAll')" clearable @change="handleQuery">
          <el-option v-for="f in PLACEMENT_FILTERS" :key="f" :label="bt(PLACEMENT_LABEL_KEYS[f])" :value="f" />
        </el-select>
      </el-form-item>
      <el-form-item :label="bt('countriesVisited')" prop="countryName">
        <el-input v-model="queryParams.countryName" :placeholder="bt('countryPlaceholder')" clearable />
      </el-form-item>
      <template #more>
        <el-form-item :label="bt('travelStyle')" prop="travelStyle">
          <el-select v-model="queryParams.travelStyle" :placeholder="bt('anyStatus')" clearable @change="handleQuery">
            <el-option v-for="dict in holidays_tour_travel_style" :key="dict.value" :label="dict.label" :value="dict.value" />
          </el-select>
        </el-form-item>
        <el-form-item :label="bt('serviceLevel')" prop="serviceLevel">
          <el-select v-model="queryParams.serviceLevel" :placeholder="bt('anyStatus')" clearable @change="handleQuery">
            <el-option v-for="dict in holidays_tour_service_level" :key="dict.value" :label="dict.label" :value="dict.value" />
          </el-select>
        </el-form-item>
        <el-form-item :label="bt('physicalRating')" prop="physicalRating">
          <el-select v-model="queryParams.physicalRating" :placeholder="bt('anyStatus')" clearable @change="handleQuery">
            <el-option v-for="dict in holidays_tour_physical_rating" :key="dict.value" :label="dict.label" :value="dict.value" />
          </el-select>
        </el-form-item>
        <el-form-item :label="bt('tourType')" prop="tripType">
          <el-select v-model="queryParams.tripType" :placeholder="bt('anyStatus')" clearable @change="handleQuery">
            <el-option v-for="dict in holidays_tour_trip_type" :key="dict.value" :label="dict.label" :value="dict.value" />
          </el-select>
        </el-form-item>
      </template>
    </bht-filter-panel>

    <el-card shadow="hover" class="table-panel">
      <template #header>
        <div class="toolbar-shell">
          <div class="table-heading">
            <h3>{{ bt('tourList') }}</h3>
          </div>
          <div class="toolbar-actions">
            <el-button type="primary" plain icon="Plus" @click="openEditor()" v-hasPermi="['boxhilltravel_manager:tour:add']">{{ bt('add') }}</el-button>
            <el-button type="info" plain icon="Top" @click="handleImport" v-hasPermi="['boxhilltravel_manager:tour:add']">{{ bt('importAction') }}</el-button>
            <el-button v-if="!multiple" type="danger" plain icon="Delete" @click="handleDelete()" v-hasPermi="['boxhilltravel_manager:tour:remove']">{{ bt('delete') }} ({{ ids.length }})</el-button>
            <right-toolbar v-model:show-search="showSearch" :search="false" @query-table="getList"></right-toolbar>
          </div>
        </div>
      </template>

      <el-table v-loading="loading" border class="data-table tour-table" :data="tourList" @selection-change="handleSelectionChange">

        <template #empty>

          <bht-empty :filtered="filtersInUse" @clear="resetQuery" />

        </template>
        <el-table-column type="selection" width="44" align="center" fixed="left" />
        <el-table-column :label="bt('tour')" prop="name" min-width="254">
          <template #default="scope">
            <div class="tour-cell">
              <el-image v-if="scope.row.coverImageUrl" class="tour-thumb" :src="scope.row.coverImageUrl" fit="cover" lazy>
                <template #error>
                  <div class="tour-thumb tour-thumb--empty"><el-icon><PictureFilled /></el-icon></div>
                </template>
              </el-image>
              <div v-else class="tour-thumb tour-thumb--empty"><el-icon><PictureFilled /></el-icon></div>
              <div class="tour-cell-text">
                <a class="tour-name-link" :title="scope.row.name" @click.prevent="openEditor(scope.row)">{{ scope.row.name }}</a>
                <span class="tour-code">{{ scope.row.code }}</span>
              </div>
            </div>
          </template>
        </el-table-column>
        <el-table-column :label="bt('countriesShort')" align="center" prop="countryNames" width="72" class-name="tour-country-col">
          <template #default="scope">
            <div v-if="scope.row.countryNames?.length" class="tour-country-flags">
              <el-tooltip v-for="(country, idx) in visibleFlags(scope.row.countryNames)" :key="`${country.name}-${idx}`" :content="country.name" placement="top" :show-after="150">
                <img v-if="country.image" class="tour-flag tour-flag--img" :src="country.image" :alt="country.name" />
                <span v-else class="tour-flag tour-flag--code" role="img" :aria-label="country.name">{{ country.code || country.name.slice(0, 2).toUpperCase() }}</span>
              </el-tooltip>
              <el-tooltip v-if="scope.row.countryNames.length > MAX_FLAGS" placement="top" :show-after="150">
                <template #content>
                  <div class="tour-country-tooltip">
                    <div v-for="(name, idx) in scope.row.countryNames" :key="`${name}-${idx}`">{{ name }}</div>
                  </div>
                </template>
                <span class="tour-flag tour-flag--more">+{{ scope.row.countryNames.length - MAX_FLAGS }}</span>
              </el-tooltip>
            </div>
            <span v-else>-</span>
          </template>
        </el-table-column>
        <el-table-column :label="bt('days')" align="center" prop="durationDays" width="64" />
        <el-table-column :label="bt('priceShort')" align="right" prop="salePrice" width="120">
          <template #default="scope">
            <div class="tour-price">
              <span class="tour-price-sale">{{ formatMoney(scope.row.salePrice, scope.row.currency) }}</span>
              <span v-if="hasDetailValue(scope.row.basePrice) && Number(scope.row.basePrice) !== Number(scope.row.salePrice)" class="tour-price-base">{{ formatMoney(scope.row.basePrice, scope.row.currency) }}</span>
              <span v-if="hasDetailValue(scope.row.singleSupplement) && Number(scope.row.singleSupplement) > 0" class="tour-price-extra" :title="bt('singleSupplement')">{{ bt('singleSuppShort') }} {{ formatMoney(scope.row.singleSupplement, scope.row.currency) }}</span>
            </div>
          </template>
        </el-table-column>
        <el-table-column :label="bt('category')" prop="travelStyle" min-width="150">
          <template #default="scope">
            <div class="tour-category-tags">
              <template v-for="cat in categoryTags(scope.row)" :key="cat.key">
                <el-tag size="small" :type="cat.type" :class="cat.cls" :title="cat.title" disable-transitions>{{ cat.label }}</el-tag>
              </template>
            </div>
          </template>
        </el-table-column>
        <el-table-column :label="bt('publishShort')" align="center" prop="status" :width="canEditTour ? 72 : 100">
          <template #default="scope">
            <el-tooltip v-if="canEditTour" :content="scope.row.status === statusActiveValue ? bt('published') : bt('draft')" placement="top" :show-after="300">
              <el-switch
                v-model="scope.row.status"
                size="small"
                :active-value="statusActiveValue"
                :inactive-value="statusInactiveValue"
                :aria-label="scope.row.status === statusActiveValue ? bt('published') : bt('draft')"
                @change="handleStatusChange(scope.row)"
              />
            </el-tooltip>
            <el-tag v-else size="small" :type="scope.row.status === statusActiveValue ? 'success' : 'info'" disable-transitions>{{ scope.row.status === statusActiveValue ? bt('published') : bt('draft') }}</el-tag>
          </template>
        </el-table-column>
        <el-table-column :label="bt('wpWebsiteShort')" min-width="104" class-name="tour-website-col">
          <template #default="scope">
            <div class="tour-placements">
              <el-tooltip v-for="tag in placementTags(scope.row)" :key="tag.key" placement="top" :show-after="200">
                <template #content>
                  <div class="tour-placement-tip">
                    <strong>{{ bt(tag.labelKey, tag.named) }}</strong>
                    <div>{{ bt(tag.hidden ? 'wpTagHiddenTip' : 'wpTagTip') }}</div>
                  </div>
                </template>
                <el-tag
                  size="small"
                  :type="tag.type"
                  :effect="tag.hidden ? 'plain' : 'light'"
                  :class="['tour-placement-tag', { 'tour-placement-tag--hidden': tag.hidden }]"
                  :aria-label="bt(tag.labelKey, tag.named)"
                  disable-transitions
                  @click="openPage(tag.page)"
                >{{ bt(tag.shortLabelKey, tag.named) }}</el-tag>
              </el-tooltip>
            </div>
          </template>
        </el-table-column>
        <el-table-column :label="bt('sort')" align="center" prop="sortOrder" width="92">
          <template #default="scope">
            <el-input-number
              v-model="scope.row.sortOrder"
              :min="0"
              :step="1"
              step-strictly
              size="small"
              :controls="false"
              :disabled="!canEditTour"
              class="tour-sort-input"
              @change="(value: number | undefined, oldValue: number | undefined) => handleSortChange(scope.row, value, oldValue)"
            />
          </template>
        </el-table-column>
        <el-table-column :label="bt('actions')" align="center" fixed="right" width="170" class-name="tour-actions-col">
          <template #default="scope">
            <div class="bht-row-actions">
              <el-button link type="primary" @click="openEditor(scope.row)" v-hasPermi="['boxhilltravel_manager:tour:edit']">{{ bt('edit') }}</el-button>
              <el-button link type="danger" @click="handleDelete(scope.row)" v-hasPermi="['boxhilltravel_manager:tour:remove']">{{ bt('delete') }}</el-button>
              <el-dropdown trigger="click" @command="(cmd: string) => handleRowMore(cmd, scope.row)">
                <el-button link type="primary">{{ bt('more') }}<el-icon class="bht-more-caret"><ArrowDown /></el-icon></el-button>
                <template #dropdown>
                  <el-dropdown-menu>
                    <el-dropdown-item command="detail" icon="View">{{ bt('details') }}</el-dropdown-item>
                    <el-dropdown-item v-if="canEditTour" command="quickEdit" icon="EditPen" divided>{{ bt('teQuickEdit') }}</el-dropdown-item>
                    <el-dropdown-item command="itinerary" icon="MapLocation">{{ bt('teOldItineraryPage') }}</el-dropdown-item>
                    <el-dropdown-item command="departure" icon="Calendar">{{ bt('teOldDeparturePage') }}</el-dropdown-item>
                    <el-dropdown-item command="serviceItem" icon="Tickets">{{ bt('teOldServicePage') }}</el-dropdown-item>
                  </el-dropdown-menu>
                </template>
              </el-dropdown>
            </div>
          </template>
        </el-table-column>
      </el-table>

      <pagination v-show="total > 0" :total="total" v-model:page="queryParams.pageNum" v-model:limit="queryParams.pageSize" @pagination="getList" />
    </el-card>
    
    <el-dialog :title="dialog.title" v-model="dialog.visible" width="750px" append-to-body>
      <el-form ref="tourFormRef" :model="form" :rules="rules" label-width="180px">
        <el-form-item :label="bt('tourCodeUnique')" prop="code">
          <el-input v-model="form.code" :placeholder="bt('enterUniqueTourCode')" />
        </el-form-item>
        <el-form-item :label="bt('tourName')" prop="name">
          <el-input v-model="form.name" :placeholder="bt('enterTourName')" />
        </el-form-item>
        <el-form-item :label="bt('description')" prop="description">
            <el-input v-model="form.description" type="textarea" :placeholder="bt('enterContent')" />
        </el-form-item>
        <el-form-item :label="bt('durationDays')" prop="durationDays">
          <el-input-number v-model="form.durationDays" controls-position="right" :min="1" />
        </el-form-item>
        <el-form-item :label="bt('travelStyle')" prop="travelStyle">
          <el-select v-model="form.travelStyle" :placeholder="bt('selectTravelStyle')">
            <el-option
                v-for="dict in holidays_tour_travel_style"
                :key="dict.value"
                :label="dict.label"
                :value="parseInt(dict.value)"
            ></el-option>
          </el-select>
        </el-form-item>
        <el-form-item :label="bt('serviceLevel')" prop="serviceLevel">
          <el-select v-model="form.serviceLevel" :placeholder="bt('selectServiceLevel')">
            <el-option
                v-for="dict in holidays_tour_service_level"
                :key="dict.value"
                :label="dict.label"
                :value="parseInt(dict.value)"
            ></el-option>
          </el-select>
        </el-form-item>
        <el-form-item :label="bt('physicalRating')" prop="physicalRating">
          <el-select v-model="form.physicalRating" :placeholder="bt('selectPhysicalRating')">
            <el-option
                v-for="dict in holidays_tour_physical_rating"
                :key="dict.value"
                :label="dict.label"
                :value="parseInt(dict.value)"
            ></el-option>
          </el-select>
        </el-form-item>
        <el-form-item :label="bt('tourType')" prop="tripType">
          <el-select v-model="form.tripType" :placeholder="bt('selectTourType')">
            <el-option
                v-for="dict in holidays_tour_trip_type"
                :key="dict.value"
                :label="dict.label"
                :value="parseInt(dict.value)"
            ></el-option>
          </el-select>
        </el-form-item>
        <el-form-item :label="bt('tag')" prop="collectionTag">
          <el-select v-model="form.collectionTag" :placeholder="bt('noTag')" clearable>
            <el-option :label="bt('noTag')" value="" />
            <el-option
                v-for="dict in holidays_tour_collection"
                :key="dict.value"
                :label="dict.label"
                :value="dict.value"
            ></el-option>
          </el-select>
        </el-form-item>
        <el-form-item :label="bt('minAge')" prop="minAge">
          <el-input-number v-model="form.minAge" controls-position="right" />
        </el-form-item>
        <el-form-item :label="bt('basePrice')" prop="basePrice">
          <el-input-number v-model="form.basePrice" controls-position="right" />
        </el-form-item>
        <el-form-item :label="bt('salePrice')" prop="salePrice">
          <el-input-number v-model="form.salePrice" controls-position="right" />
        </el-form-item>
        <el-form-item :label="bt('singleSupplement')" prop="singleSupplement">
          <el-input-number v-model="form.singleSupplement" controls-position="right" :min="0" :precision="2" :step="0.01" />
        </el-form-item>
        <el-form-item :label="bt('currency')" prop="currency">
          <el-select v-model="form.currency" :placeholder="bt('selectCurrency')">
            <el-option
                v-for="dict in holidays_currency_unit"
                :key="dict.value"
                :label="dict.label"
                :value="dict.value"
            ></el-option>
          </el-select>
        </el-form-item>
        <el-form-item :label="bt('coverImageUrl')" prop="coverImage">
          <image-upload v-model="form.coverImage" :limit="1"/>
        </el-form-item>
        <el-form-item :label="bt('mapUrl')" prop="mapImage">
          <image-upload v-model="form.mapImage" :limit="1"/>
        </el-form-item>
        <el-form-item :label="bt('galleryImages')" prop="images">
          <image-upload v-model="form.images" :limit="9"/>
          <div class="el-upload__tip">{{ bt('galleryImagesTip') }}</div>
        </el-form-item>
        <el-form-item :label="bt('videoUrl')" prop="videoUrl">
          <el-input v-model="form.videoUrl" :placeholder="bt('videoUrlTip')"/>
        </el-form-item>
        <el-form-item :label="bt('notes')" prop="notes">
            <el-input v-model="form.notes" type="textarea" :placeholder="bt('enterContent')" />
        </el-form-item>
        <el-form-item :label="bt('latestArrivalTime')" prop="latestArrivalTime">
          <el-time-picker
            v-model="form.latestArrivalTime"
            value-format="HH:mm:ss"
            :placeholder="bt('selectLatestArrivalTime')"
          />
        </el-form-item>
        <el-form-item :label="bt('earliestLeaveTime')" prop="earliestDepartureTime">
          <el-time-picker
            v-model="form.earliestDepartureTime"
            value-format="HH:mm:ss"
            :placeholder="bt('selectEarliestLeaveTime')"
          />
        </el-form-item>
        <el-form-item :label="bt('publishStatus')" prop="status">
          <el-switch
            v-model="form.status"
            :active-value="1"
            :inactive-value="0"
          />
        </el-form-item>
        <el-form-item :label="bt('sortOrder')" prop="sortOrder">
          <el-input-number v-model="form.sortOrder" :min="0" :step="1" step-strictly controls-position="right" />
          <span class="ml-2 text-xs text-[var(--el-text-color-placeholder)]">{{ bt('sortOrderTip') }}</span>
        </el-form-item>
        <el-form-item :label="bt('seoTitle')" prop="seoTitle">
          <el-input v-model="form.seoTitle" :placeholder="bt('enterSeoTitle')" />
        </el-form-item>
        <el-form-item :label="bt('seoDescription')" prop="seoDescription">
            <el-input v-model="form.seoDescription" type="textarea" :placeholder="bt('enterContent')" />
        </el-form-item>
        <el-form-item :label="bt('seoKeywords')" prop="seoKeywords">
          <el-input v-model="form.seoKeywords" :placeholder="bt('enterSeoKeywords')" />
        </el-form-item>
        <el-form-item :label="bt('deletedAt')" prop="deletedAt">
          <el-date-picker clearable
            v-model="form.deletedAt"
            type="datetime"
            value-format="YYYY-MM-DD HH:mm:ss"
            :placeholder="bt('selectDeletedAt')">
          </el-date-picker>
        </el-form-item>
      </el-form>
      <template #footer>
        <div class="dialog-footer">
          <el-button v-if="checkPermi([form.id ? 'boxhilltravel_manager:tour:edit' : 'boxhilltravel_manager:tour:add'])" :loading="buttonLoading" type="primary" @click="submitForm">{{ bt('confirm') }}</el-button>
          <el-button @click="cancel">{{ bt('cancel') }}</el-button>
        </div>
      </template>
    </el-dialog>

    <el-dialog :title="bt('tourDetails')" v-model="detailVisible" width="720px" append-to-body @closed="handleDetailClosed">
      <el-descriptions v-loading="detailLoading" class="tour-detail-descriptions" :column="2" border>
        <el-descriptions-item :label="bt('tourId')">{{ detailForm.id ?? '-' }}</el-descriptions-item>
        <el-descriptions-item :label="bt('tourCode')">{{ detailForm.code || '-' }}</el-descriptions-item>
        <el-descriptions-item :label="bt('tourName')" :span="2">{{ detailForm.name || '-' }}</el-descriptions-item>
        <el-descriptions-item :label="bt('durationDays')">{{ detailForm.durationDays ?? '-' }}</el-descriptions-item>
        <el-descriptions-item :label="bt('minAge')">{{ detailForm.minAge ?? '-' }}</el-descriptions-item>
        <el-descriptions-item :label="bt('travelStyle')">
          <dict-tag v-if="hasDetailValue(detailForm.travelStyle)" :options="holidays_tour_travel_style" :value="detailForm.travelStyle"/>
          <span v-else>-</span>
        </el-descriptions-item>
        <el-descriptions-item :label="bt('serviceLevel')">
          <dict-tag v-if="hasDetailValue(detailForm.serviceLevel)" :options="holidays_tour_service_level" :value="detailForm.serviceLevel"/>
          <span v-else>-</span>
        </el-descriptions-item>
        <el-descriptions-item :label="bt('physicalRating')">
          <dict-tag v-if="hasDetailValue(detailForm.physicalRating)" :options="holidays_tour_physical_rating" :value="detailForm.physicalRating"/>
          <span v-else>-</span>
        </el-descriptions-item>
        <el-descriptions-item :label="bt('tourType')">
          <dict-tag v-if="hasDetailValue(detailForm.tripType)" :options="holidays_tour_trip_type" :value="detailForm.tripType"/>
          <span v-else>-</span>
        </el-descriptions-item>
        <el-descriptions-item :label="bt('collectionTag')">
          <dict-tag v-if="hasDetailValue(detailForm.collectionTag)" :options="holidays_tour_collection" :value="detailForm.collectionTag"/>
          <span v-else>-</span>
        </el-descriptions-item>
        <el-descriptions-item :label="bt('countriesVisited')" :span="2">
          {{ detailForm.countryNames?.length ? detailForm.countryNames.join(' / ') : '-' }}
        </el-descriptions-item>
        <el-descriptions-item :label="bt('basePrice')">{{ detailForm.basePrice ?? '-' }}</el-descriptions-item>
        <el-descriptions-item :label="bt('salePrice')">{{ detailForm.salePrice ?? '-' }}</el-descriptions-item>
        <el-descriptions-item :label="bt('singleSupplement')">{{ detailForm.singleSupplement ?? '-' }}</el-descriptions-item>
        <el-descriptions-item :label="bt('currency')">
          <dict-tag v-if="hasDetailValue(detailForm.currency)" :options="holidays_currency_unit" :value="detailForm.currency"/>
          <span v-else>-</span>
        </el-descriptions-item>
        <el-descriptions-item :label="bt('status')">
          <el-tag :type="detailForm.status === statusActiveValue ? 'success' : 'info'">
            {{ detailForm.status === statusActiveValue ? bt('enabledStatus') : bt('disableAction') }}
          </el-tag>
        </el-descriptions-item>
        <el-descriptions-item :label="bt('coverImage')" :span="1">
          <image-preview v-if="detailForm.coverImageUrl" :src="detailForm.coverImageUrl" :width="70" :height="70"/>
          <span v-else>-</span>
        </el-descriptions-item>
        <el-descriptions-item :label="bt('mapImage')" :span="1">
          <image-preview v-if="detailForm.mapImageUrl" :src="detailForm.mapImageUrl" :width="70" :height="70"/>
          <span v-else>-</span>
        </el-descriptions-item>
        <el-descriptions-item :label="bt('galleryImages')" :span="2">
          <image-preview v-if="detailForm.imagesUrl" :src="detailForm.imagesUrl" :width="70" :height="70"/>
          <span v-else>-</span>
        </el-descriptions-item>
        <el-descriptions-item :label="bt('videoUrl')" :span="2">
          <a v-if="detailForm.videoUrl" :href="detailForm.videoUrl" target="_blank" rel="noopener">{{ detailForm.videoUrl }}</a>
          <span v-else>-</span>
        </el-descriptions-item>
        <el-descriptions-item :label="bt('description')" :span="2">{{ detailForm.description || '-' }}</el-descriptions-item>
        <el-descriptions-item :label="bt('notes')" :span="2">{{ detailForm.notes || '-' }}</el-descriptions-item>
        <el-descriptions-item :label="bt('latestArrivalTime')">{{ detailForm.latestArrivalTime || '-' }}</el-descriptions-item>
        <el-descriptions-item :label="bt('earliestLeaveTime')">{{ detailForm.earliestDepartureTime || '-' }}</el-descriptions-item>
        <el-descriptions-item :label="bt('seoTitle')" :span="2">{{ detailForm.seoTitle || '-' }}</el-descriptions-item>
        <el-descriptions-item :label="bt('seoDescription')" :span="2">{{ detailForm.seoDescription || '-' }}</el-descriptions-item>
        <el-descriptions-item :label="bt('seoKeywords')" :span="2">{{ detailForm.seoKeywords || '-' }}</el-descriptions-item>
        <el-descriptions-item :label="bt('deletedAt')" :span="2">{{ detailForm.deletedAt ? parseTime(detailForm.deletedAt) : '-' }}</el-descriptions-item>
      </el-descriptions>
      <template #footer>
        <div class="dialog-footer">
          <el-button @click="detailVisible = false">{{ bt('close') }}</el-button>
        </div>
      </template>
    </el-dialog>

    <!-- Tour batch import dialog -->
    <el-dialog
      v-model="upload.open"
      :title="upload.title"
      width="450px"
      append-to-body
      :close-on-click-modal="false"
      :show-close="!upload.isUploading"
    >
      <div v-loading="upload.isUploading" :element-loading-text="bt('importing')">
        <el-upload
          ref="uploadRef"
          :limit="1"
          accept=".xlsx, .xls"
          :headers="upload.headers"
          :action="upload.url"
          :disabled="upload.isUploading"
          :on-progress="handleFileUploadProgress"
          :on-success="handleFileSuccess"
          :on-error="handleFileError"
          :auto-upload="false"
          drag
        >
          <el-icon class="el-icon--upload">
            <UploadFilled />
          </el-icon>
          <div class="el-upload__text">
            {{ bt('importDragText') }}
            <em>{{ bt('importClickUpload') }}</em>
          </div>
          <template #tip>
            <div class="text-center el-upload__tip">
              <span>{{ bt('tourImportTip') }}</span>
              <br />
              <el-link
                type="primary"
                underline="never"
                style="font-size: 12px; vertical-align: baseline"
                @click="importTemplate"
              >
                {{ bt('downloadTemplate') }}
              </el-link>
            </div>
          </template>
        </el-upload>
      </div>
      <template #footer>
        <div class="dialog-footer">
          <el-button type="primary" :loading="upload.isUploading" @click="submitFileForm">{{ bt('confirm') }}</el-button>
          <el-button :disabled="upload.isUploading" @click="upload.open = false">{{ bt('cancel') }}</el-button>
        </div>
      </template>
    </el-dialog>
  </div>
</template>

<script setup name="Tour" lang="ts">
import { activeFilterCount } from '@/components/BhtFilterPanel/activeFilters';
import { queryText, useRouteFilter } from '../useRouteFilter';

import { useBoxhillI18n } from '../useBoxhillI18n';
import { useMenuNav } from '../useMenuNav';
import { PLACEMENT_FILTERS, PLACEMENT_LABEL_KEYS, useTourPlacements, type PlacementFilter } from '../website_placements/useTourPlacements';
import {
  addTour,
  changeTourStatus,
  updateTourSort,
  delTour,
  getTour,
  listTour,
  updateTour
} from '@/api/boxhilltravel_manager/tour';
import { TourForm, TourQuery, TourVO } from '@/api/boxhilltravel_manager/tour/types';
import { useLoading } from '@/hooks/async/useLoading';
import { useFormDialog } from '@/hooks/dialog/useFormDialog';
import { useSearchReset } from '@/hooks/form/useSearchReset';
import { useSearchToggle } from '@/hooks/form/useSearchToggle';
import { useTableSelection } from '@/hooks/table/useTableSelection';
import { useDict } from '@/utils/dict';
import { parseTime } from '@/utils/ruoyi';
import modal from '@/plugins/modal';
import { checkPermi } from '@/utils/permission';
import tab from '@/plugins/tab';
import { globalHeaders, download as requestDownload } from '@/utils/request';
import { countryFlagsOf, MAX_FLAGS } from './countryFlag';

/** At most MAX_FLAGS flags; any further countries are counted in a "+N" badge */
const visibleFlags = (names: unknown) => countryFlagsOf(names).slice(0, MAX_FLAGS);

const { bt } = useBoxhillI18n();

const { holidays_currency_unit, holidays_tour_collection, holidays_tour_physical_rating, holidays_tour_service_level, holidays_tour_trip_type, holidays_tour_travel_style } = toRefs<any>(useDict('holidays_currency_unit', 'holidays_tour_collection', 'holidays_tour_physical_rating', 'holidays_tour_service_level', 'holidays_tour_trip_type', 'holidays_tour_travel_style'));

const statusActiveValue = 1;
const statusInactiveValue = 0;

const tourList = ref<TourVO[]>([]);
const buttonLoading = ref(false);
const detailVisible = ref(false);
const detailLoading = ref(false);
const detailForm = ref<Partial<TourVO>>({});
const { loading, withLoading } = useLoading(true);
const { showSearch } = useSearchToggle();
const total = ref(0);

const queryFormRef = ref<ElFormInstance>();
const tourFormRef = ref<ElFormInstance>();
const uploadRef = ref<ElUploadInstance>();

/*** Tour batch import parameters */
const upload = reactive<ImportOption>({
  // whether to show the popup layer (tour import)
  open: false,
  // popup layer title (tour import)
  title: '',
  // whether upload is disabled
  isUploading: false,
  // whether to update existing data (this import doesn't support updates; field kept only to satisfy the type constraint)
  updateSupport: 0,
  // set the upload request headers
  headers: globalHeaders(),
  // upload URL
  url: import.meta.env.VITE_APP_BASE_API + '/boxhilltravel_manager/tour/importData'
});

const initFormData: TourForm = {
  id: undefined,
  code: undefined,
  name: undefined,
  description: undefined,
  durationDays: undefined,
  travelStyle: undefined,
  serviceLevel: undefined,
  physicalRating: undefined,
  tripType: undefined,
  collectionTag: undefined,
  minAge: undefined,
  basePrice: undefined,
  salePrice: undefined,
  singleSupplement: undefined,
  currency: undefined,
  coverImage: undefined,
  mapImage: undefined,
  images: undefined,
  videoUrl: undefined,
  notes: undefined,
  latestArrivalTime: undefined,
  earliestDepartureTime: undefined,
  status: undefined,
  sortOrder: undefined,
  seoTitle: undefined,
  seoDescription: undefined,
  seoKeywords: undefined,
  deletedAt: undefined,
}
const data = reactive<PageData<TourForm, TourQuery>>({
  form: { ...initFormData },
  queryParams: {
    pageNum: 1,
    pageSize: 10,
    code: undefined,
    name: undefined,
    countryName: undefined,
    travelStyle: undefined,
    serviceLevel: undefined,
    physicalRating: undefined,
    tripType: undefined,
    status: undefined,
    placement: undefined,
    params: {
    }
  },
  rules: {
id: [
      { required: true, message: bt('tourIdRequired'), trigger: "change" }
    ],
code: [
      { required: true, message: bt('tourCodeRequired'), trigger: "blur" }
    ],
name: [
      { required: true, message: bt('tourNameRequired'), trigger: "blur" }
    ],
durationDays: [
      { required: true, message: bt('durationDaysRequired'), trigger: "change" }
    ],
travelStyle: [
      { required: true, message: bt('travelStyleRequired'), trigger: "change" }
    ],
serviceLevel: [
      { required: true, message: bt('serviceLevelRequired'), trigger: "change" }
    ],
physicalRating: [
      { required: true, message: bt('physicalRatingRequired'), trigger: "change" }
    ],
tripType: [
      { required: true, message: bt('tourTypeRequired'), trigger: "change" }
    ],
basePrice: [
      { required: true, message: bt('basePriceRequired'), trigger: "change" }
    ],
salePrice: [
      { required: true, message: bt('salePriceRequired'), trigger: "change" }
    ],
status: [
      { required: true, message: bt('publishStatus'), trigger: "change" }
    ],
  }
});

const { queryParams, form, rules } = toRefs(data);
const { ids, single, multiple, handleSelectionChange } = useTableSelection<TourVO>(item => item.id);
const { dialog, resetForm: reset, openDialog, showDialog, closeDialog } = useFormDialog({
  form,
  formRef: tourFormRef,
  initialFormData: initFormData
});

const hasDetailValue = (value: unknown) => value !== undefined && value !== null && value !== '';

/** "More filters": collapsed by default, opened automatically when any of its fields has a value */
const showMoreFilters = ref(false);
watch(
  () => [queryParams.value.travelStyle, queryParams.value.serviceLevel, queryParams.value.physicalRating, queryParams.value.tripType],
  (values) => {
    if (values.some((value) => hasDetailValue(value))) {
      showMoreFilters.value = true;
    }
  },
  { immediate: true }
);

const findDictLabel = (options: DictDataOption[] | undefined, value: unknown) => {
  if (!hasDetailValue(value)) return undefined;
  const match = (options || []).find((item) => String(item.value) === String(value));
  return match ? match.label : String(value);
};

type CategoryTag = { key: string; label: string; title: string; type: 'primary' | 'success' | 'warning' | 'info' | 'danger'; cls?: string };

/** Compact tags for the merged "Category" column; each kind gets its own subtle colour */
const categoryTags = (row: Partial<TourVO>): CategoryTag[] => {
  const kinds: Array<{ key: string; title: string; options: DictDataOption[]; value: unknown; type: CategoryTag['type']; cls?: string }> = [
    { key: 'travelStyle', title: bt('travelStyle'), options: holidays_tour_travel_style.value, value: row.travelStyle, type: 'primary' },
    { key: 'serviceLevel', title: bt('serviceLevel'), options: holidays_tour_service_level.value, value: row.serviceLevel, type: 'success' },
    { key: 'physicalRating', title: bt('physicalRating'), options: holidays_tour_physical_rating.value, value: row.physicalRating, type: 'warning' },
    { key: 'tripType', title: bt('tourType'), options: holidays_tour_trip_type.value, value: row.tripType, type: 'info' },
    { key: 'collectionTag', title: bt('collectionTag'), options: holidays_tour_collection.value, value: row.collectionTag, type: 'danger', cls: 'tour-tag-collection' }
  ];
  const tags: CategoryTag[] = [];
  kinds.forEach((kind) => {
    const label = findDictLabel(kind.options, kind.value);
    if (label) {
      tags.push({ key: kind.key, label, title: `${kind.title}: ${label}`, type: kind.type, cls: kind.cls });
    }
  });
  return tags;
};

const DEFAULT_CURRENCY = 'USD';

/** ISO currency code for a row: the value itself, or the code inside its dict label; USD when empty/unknown */
const currencyCodeOf = (currency: unknown): string => {
  if (!hasDetailValue(currency)) return DEFAULT_CURRENCY;
  const candidates = [String(currency), findDictLabel(holidays_currency_unit.value, currency) || ''];
  for (const text of candidates) {
    const match = text.toUpperCase().match(/\b[A-Z]{3}\b/);
    if (match) {
      try {
        new Intl.NumberFormat('en-US', { style: 'currency', currency: match[0] });
        return match[0];
      } catch {
        /* not a currency code, keep looking */
      }
    }
  }
  return DEFAULT_CURRENCY;
};

/** "$2,590" for USD; other currencies get their own symbol (e.g. "A$2,590") */
const formatMoney = (value: unknown, currency?: unknown) => {
  if (!hasDetailValue(value)) return '-';
  const num = Number(value);
  if (!Number.isFinite(num)) return String(value);
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: currencyCodeOf(currency),
    minimumFractionDigits: 0,
    maximumFractionDigits: 2
  }).format(num);
};

const handleRowMore = (command: string, row: Partial<TourVO>) => {
  if (command === 'detail') handleDetail(row);
  else if (command === 'quickEdit') handleUpdate(row);
  else if (command === 'itinerary') handleItinerary(row);
  else if (command === 'departure') handleDeparture(row);
  else if (command === 'serviceItem') handleServiceItem(row);
};

/** One page to edit everything about a tour (no row = create a new tour) */
const openEditor = (row?: Partial<TourVO>) => {
  if (row?.id) {
    tab.openPage('/boxhilltravel_manager/tour_editor', bt('teEditTourTab') + row.name, { tourId: row.id });
  } else {
    tab.openPage('/boxhilltravel_manager/tour_editor', bt('teNewTour'), {});
  }
};


// Where each tour shows on the website (read-only; edited in the Featured tours / Hot Deals lists)
const { openPage } = useMenuNav();
const { load: loadPlacements, tagsFor, matches: matchesPlacement } = useTourPlacements();
const placementTags = (row: Partial<TourVO>) => (row.id ? tagsFor(row.id, row.status) : []);

const getList = async () => {
  await withLoading(async () => {
    const { placement, ...query } = queryParams.value;
    const placementsReady = loadPlacements();
    if (!placement) {
      const res = await listTour(query);
      tourList.value = res.data?.rows;
      total.value = res.data?.total;
      await placementsReady;
      return;
    }
    // The backend cannot filter by website spot: load every match of the other filters, filter here, then page
    const [res] = await Promise.all([listTour({ ...query, pageNum: 1, pageSize: 10000 }), placementsReady]);
    const rows = (res.data?.rows || []).filter(row => matchesPlacement(row.id, placement as PlacementFilter));
    const start = (query.pageNum - 1) * query.pageSize;
    tourList.value = rows.slice(start, start + query.pageSize);
    total.value = rows.length;
  });
};


const cancel = () => {
  reset();
  closeDialog();
};


/** Filters in use: the empty table then offers "Clear filters" */
const filtersInUse = computed(() => activeFilterCount(queryParams.value) > 0);

// Opened from Find anything (top bar) by someone who cannot edit tours: ?name=…
useRouteFilter(query => {
  queryParams.value.name = queryText(query, 'name') || undefined;
  queryParams.value.pageNum = 1;
}, getList);

const handleQuery = () => {
  queryParams.value.pageNum = 1;
  getList();
};

const { resetQuery } = useSearchReset({
  queryFormRef,
  queryParams,
  pageNumKey: 'pageNum',
  pageSizeKey: 'pageSize',
  initialPageSize: 10,
  resetExtras: () => {
  },
  afterReset: () => {
    handleQuery();
  }
});


const handleAdd = () => {
  openDialog(bt('addTour'));
};


const handleUpdate = async (row?: Partial<TourVO>) => {
  reset();
  const selectedId = row?.id || ids.value[0];
  const res = await getTour(selectedId);
  Object.assign(form.value, res.data);
  showDialog(bt('editTour'));
};


const handleDetail = async (row: Partial<TourVO>) => {
  if (!row.id) {
    return;
  }
  detailVisible.value = true;
  detailLoading.value = true;
  try {
    const res = await getTour(row.id);
    detailForm.value = res.data || {};
  } finally {
    detailLoading.value = false;
  }
};

const handleDetailClosed = () => {
  detailForm.value = {};
};


const submitForm = () => {
  tourFormRef.value?.validate(async (valid: boolean) => {
    if (valid) {
      buttonLoading.value = true;
      if (form.value.id) {
        await updateTour(form.value).finally(() => (buttonLoading.value = false));
      } else {
        await addTour(form.value).finally(() => (buttonLoading.value = false));
      }
      modal.msgSuccess(bt('operationSuccess'));
      closeDialog();
      await getList();
    }
  });
};


const handleDelete = async (row?: Partial<TourVO>) => {
  const selectedIds = row?.id || ids.value;
  await modal.confirm(bt('confirmDeleteTour', { ids: selectedIds }));
  await delTour(selectedIds);
  modal.msgSuccess(bt('deleteSuccess'));
  await getList();
};



const canEditTour = checkPermi(['boxhilltravel_manager:tour:edit']);

// only submit on blur/enter (no increment/decrement buttons shown), to avoid out-of-order requests from rapid clicks
const handleSortChange = async (row: Partial<TourVO>, value: number | undefined, oldValue: number | undefined) => {
  if (value === undefined || value === null) {
    row.sortOrder = oldValue;
    return;
  }
  if (value === oldValue) return;
  try {
    await updateTourSort(row.id, value);
    modal.msgSuccess(bt('sortUpdated'));
    await getList();
  } catch (err) {
    console.error('Failed to update tour sort order', err);
    row.sortOrder = oldValue;
  }
};

const handleStatusChange = async (row: Partial<TourVO>) => {
  const text = row.status === statusActiveValue ? bt('enabledStatus') : bt('disableAction');
  try {
    await modal.confirm(bt('confirmTourStatus', { action: text }));
    await changeTourStatus(row.id, row.status);
    modal.msgSuccess(text + bt('successSuffix'));
  } catch (err) {
    row.status = row.status === statusActiveValue ? statusInactiveValue : statusActiveValue;
  }
};



const handleItinerary = (row: Partial<TourVO>) => {
  tab.openPage('/boxhilltravel_manager/tour_itinerary', bt('text006') + row.name, { tourId: row.id, tourName: row.name });
};


const handleServiceItem = (row: Partial<TourVO>) => {
  tab.openPage('/boxhilltravel_manager/tour_service_item', bt('text003') + row.name, { tourId: row.id, tourName: row.name });
};


const handleDeparture = (row: Partial<TourVO>) => {
  tab.openPage('/boxhilltravel_manager/departure', bt('text002') + row.name, { tourId: row.id, tourName: row.name });
};

/** Batch import button action */
const handleImport = () => {
  upload.title = bt('tourBulkImport');
  upload.open = true;
};

/** Download import template */
const importTemplate = () => {
  requestDownload('boxhilltravel_manager/tour/importTemplate', {}, `tours_import_template_${new Date().getTime()}.xlsx`);
};

/** Handle file upload in progress */
const handleFileUploadProgress = () => {
  upload.isUploading = true;
};

const formatImportResultMessage = (message: unknown) => {
  return String(message ?? '')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/&nbsp;/gi, ' ')
    .replace(/<[^>]+>/g, '');
};

/** Handle file upload success */
const handleFileSuccess = (response: any, file: UploadFile) => {
  upload.open = false;
  upload.isUploading = false;
  uploadRef.value?.handleRemove(file);
  ElMessageBox.alert(formatImportResultMessage(response.msg), bt('importResult'), {
    customClass: 'import-result-box'
  });
  getList();
};

/** Handle file upload failure */
const handleFileError = (error: any) => {
  upload.isUploading = false;
  const message = error?.message ? formatImportResultMessage(error.message) : bt('importFailedRetry');
  modal.msgError(message);
};

/** Submit uploaded file */
const submitFileForm = () => {
  uploadRef.value?.submit();
};

onMounted(() => {
  getList();
});
</script>

<style scoped>
/* ---------- Table ---------- */
.tour-cell {
  display: flex;
  align-items: center;
  gap: 10px;
  min-width: 0;
}

.tour-thumb {
  flex: 0 0 48px;
  width: 48px;
  height: 36px;
  border-radius: 4px;
  overflow: hidden;
}

.tour-thumb--empty {
  display: flex;
  align-items: center;
  justify-content: center;
  background: var(--el-fill-color-light);
  color: var(--el-text-color-placeholder);
  font-size: 16px;
}

.tour-cell-text {
  display: flex;
  flex-direction: column;
  min-width: 0;
  line-height: 1.35;
}

.tour-name-link {
  color: var(--el-color-primary);
  cursor: pointer;
  overflow: hidden;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
}

.tour-name-link:hover {
  text-decoration: underline;
}

.tour-code {
  font-size: 12px;
  color: var(--el-text-color-secondary);
}

.tour-sort-input {
  width: 64px;
}

.tour-sort-input :deep(.el-input__inner) {
  text-align: center;
}

.tour-category-tags {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
}

.tour-tag-collection {
  font-style: italic;
}

.tour-price {
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  line-height: 1.3;
}

.tour-price-sale {
  font-weight: 500;
  color: var(--el-text-color-primary);
}

.tour-price-sale small {
  font-size: 11px;
  font-weight: 400;
  color: var(--el-text-color-secondary);
}

.tour-price-base {
  font-size: 12px;
  color: var(--el-text-color-placeholder);
  text-decoration: line-through;
}

.tour-price-extra {
  white-space: nowrap;
  font-size: 11px;
  color: var(--el-text-color-secondary);
}

/* Narrow column: tighter cell padding so two flags fit side by side */
.tour-table :deep(.tour-country-col .cell) {
  padding: 0 4px;
}

/* Flags sit in a 2x2 grid: up to 3 flags, then the "+N" badge */
.tour-country-flags {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  align-items: center;
  gap: 5px 4px;
  /* at most 2 rows of 18px flags */
  max-height: 41px;
  overflow: hidden;
}

/* Every flag, code badge and "+N" badge is the same 24x18 (4:3) box */
.tour-flag {
  box-sizing: border-box;
  flex: 0 0 auto;
  width: 24px;
  height: 18px;
  border-radius: 2px;
  cursor: default;
}

.tour-flag--img {
  display: block;
  object-fit: cover;
  /* subtle edge so white flags (Japan) stay visible */
  box-shadow: 0 0 0 1px rgba(0, 0, 0, 0.14);
}

.tour-flag--code,
.tour-flag--more {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  border: 1px solid var(--el-border-color);
  background: var(--el-fill-color-light);
  color: var(--el-text-color-regular);
  font-size: 10px;
  font-weight: 600;
  line-height: 1;
}

.tour-flag--more {
  width: auto;
  min-width: 24px;
  padding: 0 3px;
  color: var(--el-text-color-secondary);
}

/* Website column: one-word tags that wrap; the full wording is in the tooltip */
.tour-placements {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
}

.tour-placement-tag {
  cursor: pointer;
}

/* In a list but not shown on the website */
.tour-placement-tag--hidden {
  border-style: dashed;
}

.tour-placement-tip {
  max-width: 260px;
  line-height: 1.45;
}

.tour-detail-descriptions :deep(.el-descriptions__label) {
  width: 120px !important;
  min-width: 120px;
}
</style>

