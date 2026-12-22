<template>
  <enquiry-pipeline mode="proposals" />
</template>

<script setup name="TmProposal" lang="ts">
/**
 * "Proposals" menu: tailor-made enquiries whose proposal has been sent, accepted or won, with the
 * latest version, its status and expiry. The API has no list of proposals of its own
 * (only GET /tm-proposal/by-enquiry/{id}), so this reads the enquiry list filtered by stage.
 * Proposals are opened and edited in the proposal editor (enquiry/proposal.vue).
 */
import EnquiryPipeline from '../enquiry/components/EnquiryPipeline.vue';
</script>
