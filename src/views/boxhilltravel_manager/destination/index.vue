<template>
  <div class="p-2 page-shell boxhilltravel_manager-destination-page">
    <bht-filter-panel v-show="view === 'countries'" v-model:show="showSearch" :model="countryFilterModel" @search="countryPage = 1" @reset="resetCountryFilters">
      <el-form-item :label="bt('country')">
        <el-input v-model="countrySearch" :placeholder="bt('deSearchCountry')" clearable />
      </el-form-item>
      <el-form-item :label="bt('deOnWebsite')">
        <el-select v-model="statusFilter" :placeholder="bt('anyStatus')" clearable>
          <el-option :label="bt('deShownOnWebsite')" :value="1" />
          <el-option :label="bt('deHiddenOnWebsite')" :value="0" />
        </el-select>
      </el-form-item>
      <el-form-item :label="bt('dePageContent')">
        <el-select v-model="pageContentFilter" :placeholder="bt('anyStatus')" clearable>
          <el-option :label="bt('dePageContentPublished')" value="published" />
          <el-option :label="bt('dePageContentDraft')" value="draft" />
          <el-option :label="bt('deNoPageContent')" value="none" />
        </el-select>
      </el-form-item>
    </bht-filter-panel>
    <bht-filter-panel ref="queryFormRef" v-show="view === 'tree'" v-model:show="showSearch" :model="queryParams" @search="handleQuery" @reset="resetQuery">
      <el-form-item :label="bt('englishName')" prop="nameEn">
        <search-select-input
          v-model="queryParams.nameEn"
          v-model:select-value="queryParams.level"
          :options="destinationLevelOptions"
          :input-placeholder="bt('enterDestinationEnglishName')"
          :select-placeholder="bt('scope')"
          select-width="120px"
        />
      </el-form-item>
      <el-form-item :label="bt('status')" prop="status">
        <el-select v-model="queryParams.status" :placeholder="bt('anyStatus')" clearable @change="handleQuery">
          <el-option :label="bt('enabledStatus')" :value="1" />
          <el-option :label="bt('disabledStatus')" :value="0" />
        </el-select>
      </el-form-item>
    </bht-filter-panel>

    <el-card shadow="hover" class="table-panel">
      <template #header>
        <div class="toolbar-shell">
          <div class="table-heading">
            <h3>{{ bt('destinationList') }}</h3>
          </div>
          <div class="toolbar-actions">
            <el-radio-group v-model="view" class="de-list-views">
              <el-radio-button value="countries">{{ bt('deViewCountries') }}</el-radio-button>
              <el-radio-button value="tree">{{ bt('deViewTree') }}</el-radio-button>
            </el-radio-group>
            <el-button v-hasPermi="['boxhilltravel_manager:destination:add']" type="primary" plain icon="Plus" @click="handleAdd()">{{ bt('add') }}</el-button>
            <right-toolbar v-model:show-search="showSearch" :search="false" @query-table="refreshCurrentView"></right-toolbar>
          </div>
        </div>
      </template>

      <!-- Countries view: every country in one list (continents and cities stay in the tree view) -->
      <template v-if="view === 'countries'">
        <div class="de-continents">
          <button type="button" class="de-chip" :class="{ 'is-active': !continentFilter }" @click="continentFilter = undefined">
            {{ bt('deAllContinents') }} <span class="de-chip-count">{{ countries.length }}</span>
          </button>
          <button
            v-for="c in continentChips"
            :key="c.id"
            type="button"
            class="de-chip"
            :class="{ 'is-active': String(continentFilter) === String(c.id) }"
            @click="continentFilter = c.id"
          >
            {{ c.label }} <span class="de-chip-count">{{ c.count }}</span>
          </button>
          <span class="bht-cell-sub de-showing">{{ bt('deShowingN', { n: filteredCountries.length }) }}</span>
        </div>

        <el-table v-loading="countriesLoading" border class="data-table" :data="pagedCountries" row-key="id">
          <el-table-column :label="bt('country')" min-width="180">
            <template #default="{ row }">
              <div class="de-country-cell">
                <img v-if="flagOf(row)?.image" class="de-flag" :src="flagOf(row)!.image" :alt="row.nameEn" />
                <span v-else-if="flagOf(row)?.code" class="de-flag de-flag--code">{{ flagOf(row)!.code }}</span>
                <span v-else class="de-flag de-flag--code">?</span>
                <div class="de-country-text">
                  <a class="bht-cell-main" @click.prevent="openEditor(row)">{{ row.nameEn || row.name }}</a>
                  <span v-if="row.name && row.name !== row.nameEn" class="bht-cell-sub">{{ row.name }}</span>
                </div>
              </div>
            </template>
          </el-table-column>
          <el-table-column :label="bt('continent')" width="110" show-overflow-tooltip>
            <template #default="{ row }">{{ continentLabel(row.parentId) }}</template>
          </el-table-column>
          <el-table-column :label="bt('coverImage')" width="76" align="center">
            <template #default="{ row }">
              <image-preview v-if="row.imageUrl" :src="row.imageUrl" :width="48" :height="36" />
              <div v-else class="de-thumb de-thumb--empty"><el-icon><PictureFilled /></el-icon></div>
            </template>
          </el-table-column>
          <el-table-column :label="bt('deTagline')" min-width="160">
            <template #default="{ row }"><span class="de-tagline" :title="row.description">{{ row.description || '-' }}</span></template>
          </el-table-column>
          <el-table-column :label="bt('dePageContent')" width="160" align="center">
            <template #default="{ row }">
              <el-tag :type="pageContentOf(row).type" effect="plain" size="small" disable-transitions>{{ pageContentOf(row).label }}</el-tag>
            </template>
          </el-table-column>
          <el-table-column :label="bt('deTags')" width="130">
            <template #default="{ row }">
              <div class="de-tags-cell">
                <el-tag v-for="t in tagsOf(row)" :key="t.id" size="small" :type="t.dictValue === '1' ? 'primary' : 'success'" disable-transitions>
                  {{ t.dictLabel || t.dictValue }}
                </el-tag>
              </div>
            </template>
          </el-table-column>
          <el-table-column :label="bt('deTours')" width="80" align="center">
            <template #default="{ row }">
              <a v-if="tourCountOf(row)" class="de-link" @click.prevent="openEditor(row, 'tours')">{{ tourCountOf(row) }}</a>
              <span v-else>{{ tourCounts ? 0 : '-' }}</span>
            </template>
          </el-table-column>
          <el-table-column :label="bt('deOnWebsite')" width="100" align="center">
            <template #default="{ row }">
              <el-tag :type="Number(row.status) === 1 ? 'success' : 'info'" size="small" disable-transitions>
                {{ Number(row.status) === 1 ? bt('deShown') : bt('deHidden') }}
              </el-tag>
            </template>
          </el-table-column>
          <el-table-column :label="bt('actions')" width="150" align="center" fixed="right">
            <template #default="{ row }">
              <div class="bht-row-actions">
                <el-button v-hasPermi="['boxhilltravel_manager:destination:edit']" link type="primary" @click="openEditor(row)">{{ bt('edit') }}</el-button>
                <el-dropdown trigger="click" @command="(cmd: string) => handleCountryMore(cmd, row)">
                  <el-button link type="primary">{{ bt('more') }}<el-icon class="bht-more-caret"><ArrowDown /></el-icon></el-button>
                  <template #dropdown>
                    <el-dropdown-menu>
                      <el-dropdown-item v-if="canEdit" command="quickEdit" icon="EditPen">{{ bt('teQuickEdit') }}</el-dropdown-item>
                      <el-dropdown-item v-if="canAdd" command="addCity" icon="Plus">{{ bt('deAddCity') }}</el-dropdown-item>
                      <el-dropdown-item v-if="canRemove" command="delete" icon="Delete" divided>{{ bt('delete') }}</el-dropdown-item>
                    </el-dropdown-menu>
                  </template>
                </el-dropdown>
              </div>
            </template>
          </el-table-column>
        </el-table>
        <pagination
          v-show="filteredCountries.length > countryPageSize"
          v-model:page="countryPage"
          v-model:limit="countryPageSize"
          :total="filteredCountries.length"
          :page-sizes="[25, 50, 100, 300]"
        />
      </template>

      <el-table
        v-else
        v-loading="loading"
        border
        class="data-table"
        :data="destinationList"
        row-key="id"
        lazy
        :load="loadDestinationChildren"
        :tree-props="{ children: 'children', hasChildren: 'hasChildren' }"
      >
        <el-table-column :label="bt('destinationName')" prop="name" min-width="160" show-overflow-tooltip />
        <el-table-column :label="bt('level')" align="center" prop="level" width="120" >
           <template #default="scope">
            <span>{{ scope.row.level === 1 ? 'Continent' : scope.row.level === 2 ? 'Country' : scope.row.level === 3 ? 'City' : scope.row.parentId }}</span>
          </template>
        </el-table-column>
        <el-table-column :label="bt('coverImage')" align="center" prop="imageUrl" width="76">
          <template #default="scope">
            <image-preview v-if="scope.row.imageUrl" :src="scope.row.imageUrl" :width="48" :height="36" />
            <span v-else>-</span>
          </template>
        </el-table-column>
        <el-table-column :label="bt('description')" prop="description" min-width="180" show-overflow-tooltip />
        <el-table-column :label="bt('sortOrder')" align="center" prop="sort" width="90" />
        <el-table-column :label="bt('status')" align="center" prop="status" width="100">
          <template #default="scope">
            <el-tag v-if="Number(scope.row.status) === 1" size="small" type="success">{{ bt('enabledStatus') }}</el-tag>
            <el-tag v-else-if="Number(scope.row.status) === 0" size="small" type="danger">{{ bt('disabledStatus') }}</el-tag>
            <span v-else>-</span>
          </template>
        </el-table-column>
        <el-table-column fixed="right" :label="bt('actions')" align="center" width="300">
          <template #default="scope">
            <div class="bht-row-actions">
              <el-button v-if="Number(scope.row.level) === 2" v-hasPermi="['boxhilltravel_manager:destination:edit']" link type="primary" @click="openEditor(scope.row)">{{ bt('deOpenEditor') }}</el-button>
              <el-button v-hasPermi="['boxhilltravel_manager:destination:edit']" link type="primary" @click="handleUpdate(scope.row)">{{ bt('edit') }}</el-button>
              <el-button v-hasPermi="['boxhilltravel_manager:destination:add']" link type="primary" @click="handleAdd(scope.row)">{{ bt('addChild') }}</el-button>
              <el-button v-hasPermi="['boxhilltravel_manager:destination:remove']" link type="danger" @click="handleDelete(scope.row)">{{ bt('delete') }}</el-button>
            </div>
          </template>
        </el-table-column>
      </el-table>
    </el-card>

    <el-dialog v-model="dialog.visible" :title="dialog.title" width="600px" append-to-body>
      <el-form ref="destinationFormRef" :model="form" :rules="rules" label-width="120px">
        <el-form-item :label="bt('destinationName')" prop="name">
          <el-input v-model="form.name" :placeholder="bt('enterDestinationName')" />
        </el-form-item>
        <el-form-item :label="bt('englishName')" prop="nameEn">
          <el-input v-model="form.nameEn" :placeholder="bt('enterDestinationEnglishName')" />
        </el-form-item>
        <el-form-item :label="bt('parentDestination')" prop="parentId">
          <el-tree-select
            v-model="form.parentId"
            :data="destinationOptions"
            :props="{ label: 'label', children: 'children', isLeaf: 'isLeaf' }"
            value-key="id"
            node-key="id"
            :placeholder="bt('selectParentDestination')"
            check-strictly
            filterable
            clearable
            lazy
            :load="loadDestinationOptions"
            :cache-data="destinationCacheOptions"
          />
        </el-form-item>
        <el-form-item :label="bt('level')" prop="level">
          <div class="level-segmented" role="radiogroup" :aria-label="bt('level')">
            <el-button
              :type="form.level === 1 ? 'primary' : 'default'"
              :class="{ 'is-active': form.level === 1 }"
              @click="form.level = 1"
            >
              {{ bt('continent') }}</el-button>
            <el-button
              :type="form.level === 2 ? 'primary' : 'default'"
              :class="{ 'is-active': form.level === 2 }"
              @click="form.level = 2"
            >
              {{ bt('country') }}</el-button>
            <el-button
              :type="form.level === 3 ? 'primary' : 'default'"
              :class="{ 'is-active': form.level === 3 }"
              @click="form.level = 3"
            >
              {{ bt('city') }}</el-button>
          </div>
        </el-form-item>
        <el-form-item :label="bt('coverImage')" prop="image">
          <image-upload v-model="form.image" />
        </el-form-item>
        <el-form-item :label="bt('description')" prop="description">
          <el-input v-model="form.description" type="textarea" :placeholder="bt('enterDescription')" />
        </el-form-item>
        <el-form-item :label="bt('sortOrder')" prop="sort">
          <el-input-number v-model="form.sort" controls-position="right" />
        </el-form-item>
        <el-form-item :label="bt('status')" prop="status">
          <el-radio-group v-model="form.status">
            <el-radio :value="1">{{ bt('enabledStatus') }}</el-radio>
            <el-radio :value="0">{{ bt('disabledStatus') }}</el-radio>
          </el-radio-group>
        </el-form-item>
      </el-form>
      <template #footer>
        <div class="dialog-footer">
          <el-button v-if="checkPermi([form.id ? 'boxhilltravel_manager:destination:edit' : 'boxhilltravel_manager:destination:add'])" :loading="buttonLoading" type="primary" @click="submitForm">{{ bt('confirm') }}</el-button>
          <el-button @click="cancel">{{ bt('cancel') }}</el-button>
        </div>
      </template>
    </el-dialog>
  </div>
</template>

<script setup name="Destination" lang="ts">

import { useBoxhillI18n } from '../useBoxhillI18n';
import type { LoadFunction } from 'element-plus';
import SearchSelectInput, { type SearchSelectInputOption } from '@/components/SearchSelectInput/index.vue';
import {
  addDestination,
  delDestination,
  getDestination,
  listDestination,
  updateDestination
} from '@/api/boxhilltravel_manager/destination';
import type { DestinationForm, DestinationQuery, DestinationVO } from '@/api/boxhilltravel_manager/destination/types';
import { useLoading } from '@/hooks/async/useLoading';
import { useFormDialog } from '@/hooks/dialog/useFormDialog';
import { useSearchReset } from '@/hooks/form/useSearchReset';
import { useSearchToggle } from '@/hooks/form/useSearchToggle';
import modal from '@/plugins/modal';
import tab from '@/plugins/tab';
import { checkPermi } from '@/utils/permission';
import { listDestinationPageContent } from '@/api/boxhilltravel_manager/destination_page_content';
import { isHandledRequestError } from '@/utils/request';
import { matchesText } from '@/utils/plainText';
import type { DestinationPageContentVO } from '@/api/boxhilltravel_manager/destination_page_content/types';
import { listDestinationTag } from '@/api/boxhilltravel_manager/destination_tag';
import type { DestinationTagVO } from '@/api/boxhilltravel_manager/destination_tag/types';
import { listTour } from '@/api/boxhilltravel_manager/tour';
import { countryFlagsOf, type CountryFlag } from '../tour/countryFlag';

const { bt } = useBoxhillI18n();

type DestinationTableRow = DestinationVO & {
  children?: DestinationTableRow[];
  hasChildren?: boolean;
};

type DestinationOption = {
  id: string | number;
  label: string;
  children?: DestinationOption[];
  isLeaf?: boolean;
};

const destinationList = ref<DestinationTableRow[]>([]);
const destinationOptions = ref<DestinationOption[]>([]);
const destinationCacheOptions = ref<DestinationOption[]>([]);
const buttonLoading = ref(false);
const { loading, setLoading, withLoading } = useLoading(true);
const { showSearch } = useSearchToggle();

const destinationLevelOptions: SearchSelectInputOption[] = [
  { label: bt('continent'), value: 1 },
  { label: bt('country'), value: 2 },
  { label: bt('city'), value: 3 }
];

const queryFormRef = ref<ElFormInstance>();
const destinationFormRef = ref<ElFormInstance>();

const initFormData: DestinationForm = {
  id: undefined,
  name: undefined,
  nameEn: undefined,
  parentId: 0,
  level: undefined,
  image: undefined,
  description: undefined,
  sort: undefined,
  status: 1
};

const data = reactive<PageData<DestinationForm, DestinationQuery>>({
  form: { ...initFormData },
  queryParams: {
    pageNum: 1,
    pageSize: 10000,
    nameEn: undefined,
    level: undefined,
    status: undefined,
    params: {}
  },
  rules: {
    name: [{ required: true, message: bt('destinationNameRequired'), trigger: 'blur' }],
    parentId: [{ required: true, message: bt('parentDestinationRequired'), trigger: 'change' }],
    level: [{ required: true, message: bt('levelRequired'), trigger: 'change' }],
    status: [{ required: true, message: bt('text004'), trigger: 'change' }]
  }
});

const { queryParams, form, rules } = toRefs(data);
const {
  dialog,
  resetForm: reset,
  openDialog,
  showDialog,
  closeDialog
} = useFormDialog({
  form,
  formRef: destinationFormRef,
  initialFormData: initFormData
});

const hasChildLayer = (row: Pick<DestinationVO, 'level'>) => {
  return row.level == null || Number(row.level) < 3;
};

const normalizeDestinationRows = (rows: DestinationVO[]): DestinationTableRow[] => {
  return rows.map(row => ({
    ...row,
    hasChildren: hasChildLayer(row)
  }));
};

const getDestinationLabel = (row: Partial<DestinationVO>) => {
  return row.nameEn || row.name || String(row.id);
};

const toDestinationOption = (row: DestinationVO): DestinationOption => ({
  id: row.id,
  label: getDestinationLabel(row),
  isLeaf: !hasChildLayer(row)
});

const hasNameEnSearch = () => {
  return Boolean(String(queryParams.value.nameEn ?? '').trim());
};

const getRootQuery = (): DestinationQuery => {
  const query: DestinationQuery = {
    ...queryParams.value,
    pageNum: 1,
    pageSize: 10000
  };

  if (!hasNameEnSearch()) {
    query.parentId = 0;
    query.level = undefined;
  }

  return query;
};

const getChildLayerQuery = (parentId: string | number): DestinationQuery => ({
  parentId,
  status: queryParams.value.status,
  pageNum: 1,
  pageSize: 10000,
  params: {}
});


const getList = async () => {
  await withLoading(async () => {
    const res = await listDestination(getRootQuery());
    destinationList.value = normalizeDestinationRows(res.data?.rows || []);
  });
};


const loadDestinationChildren = async (
  row: DestinationTableRow,
  _treeNode: unknown,
  resolve: (data: DestinationTableRow[]) => void
) => {
  const res = await listDestination(getChildLayerQuery(row.id));
  resolve(normalizeDestinationRows(res.data?.rows || []));
};


const getTreeselect = async () => {
  const res = await listDestination({
    parentId: 0,
    pageNum: 1,
    pageSize: 10000
  });
  destinationOptions.value = [
    {
      id: 0,
      label: bt('topDestination'),
      children: (res.data?.rows || []).map(toDestinationOption),
      isLeaf: false
    }
  ];
};

const loadDestinationOptions: LoadFunction = async (node, resolve) => {
  if (node.level === 0) {
    resolve(destinationOptions.value);
    return;
  }

  const current = node.data as DestinationOption | undefined;
  if (!current || current.isLeaf) {
    resolve([]);
    return;
  }

  if (current.id === 0 && current.children?.length) {
    resolve(current.children);
    return;
  }

  const res = await listDestination({
    parentId: current.id,
    pageNum: 1,
    pageSize: 10000
  });
  resolve((res.data?.rows || []).map(toDestinationOption));
};

const cacheDestinationOption = (row?: Partial<DestinationVO>) => {
  if (!row?.id) {
    destinationCacheOptions.value = [];
    return;
  }
  destinationCacheOptions.value = [
    {
      id: row.id,
      label: getDestinationLabel(row),
      isLeaf: !hasChildLayer(row as DestinationVO)
    }
  ];
};

const cacheDestinationOptionById = async (id?: string | number) => {
  if (!id || Number(id) === 0) {
    destinationCacheOptions.value = [];
    return;
  }
  const res = await getDestination(id);
  cacheDestinationOption(res.data);
};

const cancel = () => {
  reset();
  destinationCacheOptions.value = [];
  closeDialog();
};


const handleQuery = () => {
  getList();
};

const { resetQuery } = useSearchReset({
  queryFormRef,
  queryParams,
  resetExtras: () => {
    queryParams.value.pageNum = 1;
    queryParams.value.pageSize = 10000;
  },
  afterReset: () => {
    handleQuery();
  }
});


const handleAdd = async (row?: Partial<DestinationTableRow>) => {
  openDialog(bt('addDestination'));
  await getTreeselect();
  form.value.parentId = row?.id ?? 0;
  cacheDestinationOption(row);
};


const handleUpdate = async (row: Partial<DestinationTableRow>) => {
  if (!row.id) {
    return;
  }
  reset();
  await getTreeselect();
  const res = await getDestination(row.id);
  Object.assign(form.value, res.data);
  await cacheDestinationOptionById(res.data?.parentId);
  showDialog(bt('editDestination'));
};


const submitForm = () => {
  destinationFormRef.value?.validate(async (valid: boolean) => {
    if (valid) {
      buttonLoading.value = true;
      if (form.value.id) {
        await updateDestination(form.value).finally(() => (buttonLoading.value = false));
      } else {
        await addDestination(form.value).finally(() => (buttonLoading.value = false));
      }
      modal.msgSuccess(bt('operationSuccess'));
      closeDialog();
      await refreshCurrentView();
    }
  });
};


const handleDelete = async (row: Partial<DestinationTableRow>) => {
  if (!row.id) {
    return;
  }
  await modal.confirm(bt('confirmDeleteDestination', { name: row.name || row.id }));
  setLoading(true);
  try {
    await delDestination(row.id).finally(() => setLoading(false));
  } catch (error) {
    // Refused because tours, pages or places still use it: show the full reason and suggest hiding
    if (isHandledRequestError(error)) {
      modal.alertWarning(bt('deDeleteRefused', { reason: (error as Error).message }));
      return;
    }
    throw error;
  }
  modal.msgSuccess(bt('deleteSuccess'));
  await refreshCurrentView();
};


/* ---------- Countries view ---------- */
const view = ref<'countries' | 'tree'>('countries');
const countries = ref<DestinationVO[]>([]);
const continentRows = ref<DestinationVO[]>([]);
const countriesLoading = ref(false);
const pageContentByCountry = ref<Record<string, DestinationPageContentVO>>({});
const tagsByCountry = ref<Record<string, DestinationTagVO[]>>({});
/** country name -> number of tours whose itinerary visits it; undefined when tours could not be loaded */
const tourCounts = ref<Record<string, number>>();
const continentFilter = ref<string | number>();
const countrySearch = ref('');
const statusFilter = ref<number>();
const pageContentFilter = ref<'published' | 'draft' | 'none'>();
const countryPage = ref(1);
/** Countries view filters are applied as you type; the filter card only needs a model for its form */
const countryFilterModel = computed(() => ({ countrySearch: countrySearch.value, statusFilter: statusFilter.value, pageContentFilter: pageContentFilter.value }));
const resetCountryFilters = () => {
  countrySearch.value = '';
  statusFilter.value = undefined;
  pageContentFilter.value = undefined;
  continentFilter.value = undefined;
};
const countryPageSize = ref(50);
const canAdd = checkPermi(['boxhilltravel_manager:destination:add']);
const canEdit = checkPermi(['boxhilltravel_manager:destination:edit']);
const canRemove = checkPermi(['boxhilltravel_manager:destination:remove']);

const flagCache = new Map<string, CountryFlag | undefined>();
const flagOf = (row: Partial<DestinationVO>) => {
  const key = row.nameEn || row.name || '';
  if (!flagCache.has(key)) flagCache.set(key, countryFlagsOf([key])[0]);
  return flagCache.get(key);
};
const continentLabel = (id?: string | number) => {
  const c = continentRows.value.find((x) => String(x.id) === String(id));
  return c ? c.nameEn || c.name : '-';
};
const pageContentStateOf = (row: Partial<DestinationVO>): 'published' | 'draft' | 'none' => {
  const pc = pageContentByCountry.value[String(row.id)];
  if (!pc) return 'none';
  return Number(pc.status) === 1 ? 'published' : 'draft';
};
const pageContentOf = (row: Partial<DestinationVO>) => {
  const state = pageContentStateOf(row);
  if (state === 'published') return { label: bt('dePageContentPublished'), type: 'success' as const };
  if (state === 'draft') return { label: bt('dePageContentDraftShort'), type: 'danger' as const };
  return { label: bt('deNoPageContent'), type: 'info' as const };
};
const tagsOf = (row: Partial<DestinationVO>) => tagsByCountry.value[String(row.id)] || [];
const tourCountOf = (row: Partial<DestinationVO>) => (row.name && tourCounts.value?.[row.name]) || 0;

const continentChips = computed(() =>
  continentRows.value
    .map((c) => ({ id: c.id, label: c.nameEn || c.name, count: countries.value.filter((x) => String(x.parentId) === String(c.id)).length }))
    .filter((c) => c.count > 0)
);
const filteredCountries = computed(() => {
  const q = countrySearch.value.trim().toLowerCase();
  return countries.value.filter(
    (row) =>
      (continentFilter.value === undefined || String(row.parentId) === String(continentFilter.value)) &&
      (statusFilter.value === undefined || statusFilter.value === null || Number(row.status) === statusFilter.value) &&
      (!pageContentFilter.value || pageContentStateOf(row) === pageContentFilter.value) &&
      matchesText(q, row.nameEn, row.name)
  );
});
const pagedCountries = computed(() => filteredCountries.value.slice((countryPage.value - 1) * countryPageSize.value, countryPage.value * countryPageSize.value));
watch([continentFilter, countrySearch, statusFilter, pageContentFilter], () => (countryPage.value = 1));

/** One request each: countries, continents, page content, tags, tours (counts are worked out here) */
const getCountries = async () => {
  countriesLoading.value = true;
  try {
    const [countryRes, continentRes] = await Promise.all([
      listDestination({ level: 2, pageNum: 1, pageSize: 10000 }),
      listDestination({ parentId: 0, pageNum: 1, pageSize: 1000 })
    ]);
    countries.value = (countryRes.data?.rows || [])
      .filter((r) => Number(r.level) === 2)
      .sort((a, b) => (a.nameEn || a.name || '').localeCompare(b.nameEn || b.name || ''));
    continentRows.value = continentRes.data?.rows || [];
  } finally {
    countriesLoading.value = false;
  }
  // extra columns: each loads on its own so one failing (e.g. no permission) doesn't hide the list
  listDestinationPageContent({ pageNum: 1, pageSize: 1000 })
    .then((res) => {
      const map: Record<string, DestinationPageContentVO> = {};
      (res.data?.rows || []).forEach((r) => (map[String(r.destinationId)] = r));
      pageContentByCountry.value = map;
    })
    .catch(() => undefined);
  listDestinationTag({ pageNum: 1, pageSize: 1000 })
    .then((res) => {
      const map: Record<string, DestinationTagVO[]> = {};
      (res.data?.rows || []).forEach((r) => (map[String(r.destinationId)] ||= []).push(r));
      tagsByCountry.value = map;
    })
    .catch(() => undefined);
  listTour({ pageNum: 1, pageSize: 2000 })
    .then((res) => {
      const map: Record<string, number> = {};
      (res.data?.rows || []).forEach((t) => (t.countryNames || []).forEach((n) => (map[n] = (map[n] || 0) + 1)));
      tourCounts.value = map;
    })
    .catch(() => (tourCounts.value = undefined));
};

const refreshCurrentView = () => (view.value === 'countries' ? getCountries() : getList());
watch(view, (v) => {
  if (v === 'tree' && !destinationList.value.length) getList();
  if (v === 'countries') getCountries();
});

/** One page for everything about a country */
const openEditor = (row: Partial<DestinationVO>, section?: string) => {
  tab.openPage('/boxhilltravel_manager/destination_editor', bt('teEditTourTab') + (row.nameEn || row.name), {
    destinationId: row.id,
    ...(section ? { section } : {})
  });
};

const handleCountryMore = (command: string, row: Partial<DestinationVO>) => {
  if (command === 'quickEdit') handleUpdate(row);
  else if (command === 'addCity') handleAdd(row);
  else if (command === 'delete') handleDelete(row);
};

onMounted(() => {
  getCountries();
});
</script>

<style lang="scss" src="../tour_editor/tourEditor.scss"></style>
<style lang="scss" src="../destination_editor/destinationEditor.scss"></style>
<style scoped>
/* Same text size as every other table cell */
.de-tagline {
  font-size: 14px;
}

.de-showing {
  display: inline-flex;
  align-items: center;
  margin-left: 4px;
}

.level-segmented {
  display: inline-flex;
  overflow: hidden;
}

.level-segmented :deep(.el-button) {
  margin: 0;
  border-radius: 0 !important;
}

.level-segmented :deep(.el-button + .el-button) {
  margin-left: -1px;
}

.level-segmented :deep(.el-button:first-child) {
  border-top-left-radius: 0 !important;
  border-bottom-left-radius: 0 !important;
}

.level-segmented :deep(.el-button:last-child) {
  border-top-right-radius: 0 !important;
  border-bottom-right-radius: 0 !important;
}
</style>
