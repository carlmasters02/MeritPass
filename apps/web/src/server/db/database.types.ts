
export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]

export type Database = {
  
  "graphql_public": {
          Tables: {
            [_ in never]: never
          }
          Views: {
            [_ in never]: never
          }
          Functions: {
            "graphql":
{ Args: { "extensions"?: Json,"operationName"?: string,"query"?: string,"variables"?: Json }; Returns: Json
                           }
          }
          Enums: {
            [_ in never]: never
          }
          CompositeTypes: {
            [_ in never]: never
          }
        },"public": {
          Tables: {
            "ai_operations": {
                  Row: {
                    "actor_id": string | null,"attempt_count": number,"correlation_id": string,"cost_usd_micros": number | null,"created_at": string,"error_code": string | null,"exemplar_set_id": string | null,"finished_at": string | null,"id": string,"input_hash": string,"input_tokens": number | null,"is_mock": boolean,"kind": Database["public"]['Enums']["ai_op_kind"],"latency_ms": number | null,"model": string | null,"org_id": string | null,"output": Json | null,"output_tokens": number | null,"prompt_id": string,"prompt_version": string,"provider": string,"stage": string | null,"started_at": string | null,"status": Database["public"]['Enums']["ai_op_status"],"subject_id": string,"subject_type": string,"validation_errors": Json | null
                  }
                  ComputedFields: never
                  Insert: {
                    "actor_id"?: string | null,"attempt_count"?: number,"correlation_id": string,"cost_usd_micros"?: number | null,"created_at"?: string,"error_code"?: string | null,"exemplar_set_id"?: string | null,"finished_at"?: string | null,"id"?: string,"input_hash": string,"input_tokens"?: number | null,"is_mock"?: boolean,"kind": Database["public"]['Enums']["ai_op_kind"],"latency_ms"?: number | null,"model"?: string | null,"org_id"?: string | null,"output"?: Json | null,"output_tokens"?: number | null,"prompt_id": string,"prompt_version": string,"provider": string,"stage"?: string | null,"started_at"?: string | null,"status"?: Database["public"]['Enums']["ai_op_status"],"subject_id": string,"subject_type": string,"validation_errors"?: Json | null
                  }
                  Update: {
                    "actor_id"?: string | null,"attempt_count"?: number,"correlation_id"?: string,"cost_usd_micros"?: number | null,"created_at"?: string,"error_code"?: string | null,"exemplar_set_id"?: string | null,"finished_at"?: string | null,"id"?: string,"input_hash"?: string,"input_tokens"?: number | null,"is_mock"?: boolean,"kind"?: Database["public"]['Enums']["ai_op_kind"],"latency_ms"?: number | null,"model"?: string | null,"org_id"?: string | null,"output"?: Json | null,"output_tokens"?: number | null,"prompt_id"?: string,"prompt_version"?: string,"provider"?: string,"stage"?: string | null,"started_at"?: string | null,"status"?: Database["public"]['Enums']["ai_op_status"],"subject_id"?: string,"subject_type"?: string,"validation_errors"?: Json | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "ai_operations_actor_id_fkey"
      columns: ["actor_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "ai_operations_org_id_fkey"
      columns: ["org_id"]
isOneToOne: false
      referencedRelation: "organizations"
      referencedColumns: ["id"]
    }
                  ]
                },"application_status_events": {
                  Row: {
                    "actor_id": string | null,"actor_role": string,"application_id": string,"created_at": string,"from_status": Database["public"]['Enums']["application_status"] | null,"id": string,"note": string | null,"to_status": Database["public"]['Enums']["application_status"]
                  }
                  ComputedFields: never
                  Insert: {
                    "actor_id"?: string | null,"actor_role": string,"application_id": string,"created_at"?: string,"from_status"?: Database["public"]['Enums']["application_status"] | null,"id"?: string,"note"?: string | null,"to_status": Database["public"]['Enums']["application_status"]
                  }
                  Update: {
                    "actor_id"?: string | null,"actor_role"?: string,"application_id"?: string,"created_at"?: string,"from_status"?: Database["public"]['Enums']["application_status"] | null,"id"?: string,"note"?: string | null,"to_status"?: Database["public"]['Enums']["application_status"]
                  }
                  Relationships: [
                    {
      foreignKeyName: "application_status_events_actor_id_fkey"
      columns: ["actor_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "application_status_events_application_id_fkey"
      columns: ["application_id"]
isOneToOne: false
      referencedRelation: "applications"
      referencedColumns: ["id"]
    }
                  ]
                },"applications": {
                  Row: {
                    "assessment_version_id": string,"created_at": string,"details_snapshot": Json | null,"id": string,"identity_snapshot": Json | null,"motivation": string | null,"opportunity_id": string,"org_id": string,"status": Database["public"]['Enums']["application_status"],"student_id": string,"submitted_at": string | null,"time_accommodation_pct": number,"updated_after_submission": boolean,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "assessment_version_id": string,"created_at"?: string,"details_snapshot"?: Json | null,"id"?: string,"identity_snapshot"?: Json | null,"motivation"?: string | null,"opportunity_id": string,"org_id": string,"status"?: Database["public"]['Enums']["application_status"],"student_id": string,"submitted_at"?: string | null,"time_accommodation_pct"?: number,"updated_after_submission"?: boolean,"updated_at"?: string
                  }
                  Update: {
                    "assessment_version_id"?: string,"created_at"?: string,"details_snapshot"?: Json | null,"id"?: string,"identity_snapshot"?: Json | null,"motivation"?: string | null,"opportunity_id"?: string,"org_id"?: string,"status"?: Database["public"]['Enums']["application_status"],"student_id"?: string,"submitted_at"?: string | null,"time_accommodation_pct"?: number,"updated_after_submission"?: boolean,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "applications_assessment_version_id_fkey"
      columns: ["assessment_version_id"]
isOneToOne: false
      referencedRelation: "assessment_versions"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "applications_opportunity_id_fkey"
      columns: ["opportunity_id"]
isOneToOne: false
      referencedRelation: "opportunities"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "applications_org_id_fkey"
      columns: ["org_id"]
isOneToOne: false
      referencedRelation: "organizations"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "applications_student_id_fkey"
      columns: ["student_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"assessment_attempts": {
                  Row: {
                    "application_id": string,"deadline_at": string,"id": string,"pledge_version": string | null,"pledged_at": string | null,"started_at": string,"status": Database["public"]['Enums']["attempt_status"],"submitted_at": string | null,"version_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "application_id": string,"deadline_at": string,"id"?: string,"pledge_version"?: string | null,"pledged_at"?: string | null,"started_at"?: string,"status"?: Database["public"]['Enums']["attempt_status"],"submitted_at"?: string | null,"version_id": string
                  }
                  Update: {
                    "application_id"?: string,"deadline_at"?: string,"id"?: string,"pledge_version"?: string | null,"pledged_at"?: string | null,"started_at"?: string,"status"?: Database["public"]['Enums']["attempt_status"],"submitted_at"?: string | null,"version_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "assessment_attempts_application_id_fkey"
      columns: ["application_id"]
isOneToOne: true
      referencedRelation: "applications"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "assessment_attempts_version_id_fkey"
      columns: ["version_id"]
isOneToOne: false
      referencedRelation: "assessment_versions"
      referencedColumns: ["id"]
    }
                  ]
                },"assessment_item_keys": {
                  Row: {
                    "correct_option_ids": (string)[],"explanation": Json | null,"item_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "correct_option_ids": (string)[],"explanation"?: Json | null,"item_id": string
                  }
                  Update: {
                    "correct_option_ids"?: (string)[],"explanation"?: Json | null,"item_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "assessment_item_keys_item_id_fkey"
      columns: ["item_id"]
isOneToOne: true
      referencedRelation: "assessment_items"
      referencedColumns: ["id"]
    }
                  ]
                },"assessment_items": {
                  Row: {
                    "competency_id": string,"id": string,"max_chars": number | null,"options": Json | null,"ord": number,"points": number,"prompt": NonNullable<Json>,"response_language_policy": string,"section_id": string,"type": Database["public"]['Enums']["item_type"],"version_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "competency_id": string,"id"?: string,"max_chars"?: number | null,"options"?: Json | null,"ord": number,"points"?: number,"prompt": NonNullable<Json>,"response_language_policy"?: string,"section_id": string,"type": Database["public"]['Enums']["item_type"],"version_id": string
                  }
                  Update: {
                    "competency_id"?: string,"id"?: string,"max_chars"?: number | null,"options"?: Json | null,"ord"?: number,"points"?: number,"prompt"?: NonNullable<Json>,"response_language_policy"?: string,"section_id"?: string,"type"?: Database["public"]['Enums']["item_type"],"version_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "assessment_items_competency_id_fkey"
      columns: ["competency_id"]
isOneToOne: false
      referencedRelation: "competencies"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "assessment_items_section_id_fkey"
      columns: ["section_id"]
isOneToOne: false
      referencedRelation: "assessment_sections"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "assessment_items_version_id_fkey"
      columns: ["version_id"]
isOneToOne: false
      referencedRelation: "assessment_versions"
      referencedColumns: ["id"]
    }
                  ]
                },"assessment_sections": {
                  Row: {
                    "id": string,"ord": number,"stimulus": Json | null,"stimulus_kind": string | null,"title": NonNullable<Json>,"version_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "id"?: string,"ord": number,"stimulus"?: Json | null,"stimulus_kind"?: string | null,"title": NonNullable<Json>,"version_id": string
                  }
                  Update: {
                    "id"?: string,"ord"?: number,"stimulus"?: Json | null,"stimulus_kind"?: string | null,"title"?: NonNullable<Json>,"version_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "assessment_sections_version_id_fkey"
      columns: ["version_id"]
isOneToOne: false
      referencedRelation: "assessment_versions"
      referencedColumns: ["id"]
    }
                  ]
                },"assessment_versions": {
                  Row: {
                    "ai_tools_policy": string,"content_hash": string | null,"created_at": string,"generated_by_operation_id": string | null,"id": string,"instructions": NonNullable<Json>,"language_accommodations": NonNullable<Json>,"opportunity_id": string,"org_id": string,"permitted_resources": NonNullable<Json>,"published_at": string | null,"published_by": string | null,"requirement_set_id": string,"status": Database["public"]['Enums']["version_status"],"time_limit_minutes": number,"version": number
                  }
                  ComputedFields: never
                  Insert: {
                    "ai_tools_policy"?: string,"content_hash"?: string | null,"created_at"?: string,"generated_by_operation_id"?: string | null,"id"?: string,"instructions": NonNullable<Json>,"language_accommodations": NonNullable<Json>,"opportunity_id": string,"org_id": string,"permitted_resources": NonNullable<Json>,"published_at"?: string | null,"published_by"?: string | null,"requirement_set_id": string,"status"?: Database["public"]['Enums']["version_status"],"time_limit_minutes": number,"version": number
                  }
                  Update: {
                    "ai_tools_policy"?: string,"content_hash"?: string | null,"created_at"?: string,"generated_by_operation_id"?: string | null,"id"?: string,"instructions"?: NonNullable<Json>,"language_accommodations"?: NonNullable<Json>,"opportunity_id"?: string,"org_id"?: string,"permitted_resources"?: NonNullable<Json>,"published_at"?: string | null,"published_by"?: string | null,"requirement_set_id"?: string,"status"?: Database["public"]['Enums']["version_status"],"time_limit_minutes"?: number,"version"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "assessment_versions_opportunity_id_fkey"
      columns: ["opportunity_id"]
isOneToOne: false
      referencedRelation: "opportunities"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "assessment_versions_org_id_fkey"
      columns: ["org_id"]
isOneToOne: false
      referencedRelation: "organizations"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "assessment_versions_published_by_fkey"
      columns: ["published_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "assessment_versions_requirement_set_id_fkey"
      columns: ["requirement_set_id"]
isOneToOne: false
      referencedRelation: "requirement_sets"
      referencedColumns: ["id"]
    }
                  ]
                },"audit_events": {
                  Row: {
                    "action": string,"actor_id": string | null,"actor_role": string | null,"correlation_id": string | null,"created_at": string,"id": number,"ip_hash": string | null,"metadata": NonNullable<Json>,"org_id": string | null,"subject_id": string | null,"subject_type": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "action": string,"actor_id"?: string | null,"actor_role"?: string | null,"correlation_id"?: string | null,"created_at"?: string,"id"?: never,"ip_hash"?: string | null,"metadata"?: NonNullable<Json>,"org_id"?: string | null,"subject_id"?: string | null,"subject_type"?: string | null
                  }
                  Update: {
                    "action"?: string,"actor_id"?: string | null,"actor_role"?: string | null,"correlation_id"?: string | null,"created_at"?: string,"id"?: never,"ip_hash"?: string | null,"metadata"?: NonNullable<Json>,"org_id"?: string | null,"subject_id"?: string | null,"subject_type"?: string | null
                  }
                  Relationships: [
                    
                  ]
                },"competencies": {
                  Row: {
                    "derived_from_requirement_ids": (string)[],"description": NonNullable<Json>,"id": string,"indicators": NonNullable<Json>,"is_essential": boolean,"key": string,"name": NonNullable<Json>,"origin": string,"required_language": string | null,"set_id": string,"type": Database["public"]['Enums']["competency_type"],"weight": number
                  }
                  ComputedFields: never
                  Insert: {
                    "derived_from_requirement_ids"?: (string)[],"description": NonNullable<Json>,"id"?: string,"indicators"?: NonNullable<Json>,"is_essential"?: boolean,"key": string,"name": NonNullable<Json>,"origin"?: string,"required_language"?: string | null,"set_id": string,"type": Database["public"]['Enums']["competency_type"],"weight"?: number
                  }
                  Update: {
                    "derived_from_requirement_ids"?: (string)[],"description"?: NonNullable<Json>,"id"?: string,"indicators"?: NonNullable<Json>,"is_essential"?: boolean,"key"?: string,"name"?: NonNullable<Json>,"origin"?: string,"required_language"?: string | null,"set_id"?: string,"type"?: Database["public"]['Enums']["competency_type"],"weight"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "competencies_set_id_fkey"
      columns: ["set_id"]
isOneToOne: false
      referencedRelation: "requirement_sets"
      referencedColumns: ["id"]
    }
                  ]
                },"competency_results": {
                  Row: {
                    "competency_id": string,"computed_at": string,"confidence": Database["public"]['Enums']["confidence_level"],"evaluation_id": string,"has_override": boolean,"id": string,"items_assessed": number,"level": Database["public"]['Enums']["competency_level"],"score_ratio": number | null
                  }
                  ComputedFields: never
                  Insert: {
                    "competency_id": string,"computed_at"?: string,"confidence": Database["public"]['Enums']["confidence_level"],"evaluation_id": string,"has_override"?: boolean,"id"?: string,"items_assessed": number,"level": Database["public"]['Enums']["competency_level"],"score_ratio"?: number | null
                  }
                  Update: {
                    "competency_id"?: string,"computed_at"?: string,"confidence"?: Database["public"]['Enums']["confidence_level"],"evaluation_id"?: string,"has_override"?: boolean,"id"?: string,"items_assessed"?: number,"level"?: Database["public"]['Enums']["competency_level"],"score_ratio"?: number | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "competency_results_competency_id_fkey"
      columns: ["competency_id"]
isOneToOne: false
      referencedRelation: "competencies"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "competency_results_evaluation_id_fkey"
      columns: ["evaluation_id"]
isOneToOne: false
      referencedRelation: "evaluations"
      referencedColumns: ["id"]
    }
                  ]
                },"competency_reviews": {
                  Row: {
                    "competency_id": string,"evaluation_id": string,"evidence_viewed_at": string,"id": string,"note": string | null,"outcome": string,"reviewed_at": string,"reviewer_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "competency_id": string,"evaluation_id": string,"evidence_viewed_at": string,"id"?: string,"note"?: string | null,"outcome": string,"reviewed_at"?: string,"reviewer_id": string
                  }
                  Update: {
                    "competency_id"?: string,"evaluation_id"?: string,"evidence_viewed_at"?: string,"id"?: string,"note"?: string | null,"outcome"?: string,"reviewed_at"?: string,"reviewer_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "competency_reviews_competency_id_fkey"
      columns: ["competency_id"]
isOneToOne: false
      referencedRelation: "competencies"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "competency_reviews_evaluation_id_fkey"
      columns: ["evaluation_id"]
isOneToOne: false
      referencedRelation: "evaluations"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "competency_reviews_reviewer_id_fkey"
      columns: ["reviewer_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"consent_records": {
                  Row: {
                    "context": NonNullable<Json>,"granted_at": string,"id": string,"kind": Database["public"]['Enums']["consent_kind"],"policy_version": string,"user_id": string,"withdrawn_at": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "context"?: NonNullable<Json>,"granted_at"?: string,"id"?: string,"kind": Database["public"]['Enums']["consent_kind"],"policy_version": string,"user_id": string,"withdrawn_at"?: string | null
                  }
                  Update: {
                    "context"?: NonNullable<Json>,"granted_at"?: string,"id"?: string,"kind"?: Database["public"]['Enums']["consent_kind"],"policy_version"?: string,"user_id"?: string,"withdrawn_at"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "consent_records_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"criterion_scores": {
                  Row: {
                    "confirm_note": string | null,"confirm_reason_code": string | null,"confirmed_at": string | null,"confirmed_by": string | null,"created_at": string,"created_by": string | null,"criterion_id": string | null,"evaluation_id": string,"evidence_quotes": NonNullable<Json>,"flags": (string)[],"id": string,"item_id": string,"max_score": number,"override_reason": string | null,"rationale": Json | null,"run_scores": (number)[] | null,"score": number,"source": Database["public"]['Enums']["score_source"],"superseded_by": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "confirm_note"?: string | null,"confirm_reason_code"?: string | null,"confirmed_at"?: string | null,"confirmed_by"?: string | null,"created_at"?: string,"created_by"?: string | null,"criterion_id"?: string | null,"evaluation_id": string,"evidence_quotes"?: NonNullable<Json>,"flags"?: (string)[],"id"?: string,"item_id": string,"max_score": number,"override_reason"?: string | null,"rationale"?: Json | null,"run_scores"?: (number)[] | null,"score": number,"source": Database["public"]['Enums']["score_source"],"superseded_by"?: string | null
                  }
                  Update: {
                    "confirm_note"?: string | null,"confirm_reason_code"?: string | null,"confirmed_at"?: string | null,"confirmed_by"?: string | null,"created_at"?: string,"created_by"?: string | null,"criterion_id"?: string | null,"evaluation_id"?: string,"evidence_quotes"?: NonNullable<Json>,"flags"?: (string)[],"id"?: string,"item_id"?: string,"max_score"?: number,"override_reason"?: string | null,"rationale"?: Json | null,"run_scores"?: (number)[] | null,"score"?: number,"source"?: Database["public"]['Enums']["score_source"],"superseded_by"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "criterion_scores_confirmed_by_fkey"
      columns: ["confirmed_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "criterion_scores_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "criterion_scores_criterion_id_fkey"
      columns: ["criterion_id"]
isOneToOne: false
      referencedRelation: "rubric_criteria"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "criterion_scores_evaluation_id_fkey"
      columns: ["evaluation_id"]
isOneToOne: false
      referencedRelation: "evaluations"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "criterion_scores_item_id_fkey"
      columns: ["item_id"]
isOneToOne: false
      referencedRelation: "assessment_items"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "criterion_scores_superseded_by_fkey"
      columns: ["superseded_by"]
isOneToOne: false
      referencedRelation: "criterion_scores"
      referencedColumns: ["id"]
    }
                  ]
                },"dataset_versions": {
                  Row: {
                    "content_hash": string,"created_at": string,"external_ref": Json | null,"id": string,"name": string,"notes": string | null,"purpose": string,"record_count": number,"review_status": string,"source": string,"version": string
                  }
                  ComputedFields: never
                  Insert: {
                    "content_hash": string,"created_at"?: string,"external_ref"?: Json | null,"id"?: string,"name": string,"notes"?: string | null,"purpose": string,"record_count": number,"review_status": string,"source": string,"version": string
                  }
                  Update: {
                    "content_hash"?: string,"created_at"?: string,"external_ref"?: Json | null,"id"?: string,"name"?: string,"notes"?: string | null,"purpose"?: string,"record_count"?: number,"review_status"?: string,"source"?: string,"version"?: string
                  }
                  Relationships: [
                    
                  ]
                },"evaluations": {
                  Row: {
                    "attempt_id": string,"completed_at": string | null,"created_at": string,"exemplar_set_id": string | null,"human_review_attested": boolean,"human_review_completed_at": string | null,"human_review_completed_by": string | null,"human_review_summary": string | null,"id": string,"model": string | null,"needs_human_review": boolean,"org_id": string,"prompt_version": string | null,"review_reasons": (string)[],"status": Database["public"]['Enums']["eval_status"]
                  }
                  ComputedFields: never
                  Insert: {
                    "attempt_id": string,"completed_at"?: string | null,"created_at"?: string,"exemplar_set_id"?: string | null,"human_review_attested"?: boolean,"human_review_completed_at"?: string | null,"human_review_completed_by"?: string | null,"human_review_summary"?: string | null,"id"?: string,"model"?: string | null,"needs_human_review"?: boolean,"org_id": string,"prompt_version"?: string | null,"review_reasons"?: (string)[],"status"?: Database["public"]['Enums']["eval_status"]
                  }
                  Update: {
                    "attempt_id"?: string,"completed_at"?: string | null,"created_at"?: string,"exemplar_set_id"?: string | null,"human_review_attested"?: boolean,"human_review_completed_at"?: string | null,"human_review_completed_by"?: string | null,"human_review_summary"?: string | null,"id"?: string,"model"?: string | null,"needs_human_review"?: boolean,"org_id"?: string,"prompt_version"?: string | null,"review_reasons"?: (string)[],"status"?: Database["public"]['Enums']["eval_status"]
                  }
                  Relationships: [
                    {
      foreignKeyName: "evaluations_attempt_id_fkey"
      columns: ["attempt_id"]
isOneToOne: false
      referencedRelation: "assessment_attempts"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "evaluations_human_review_completed_by_fkey"
      columns: ["human_review_completed_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "evaluations_org_id_fkey"
      columns: ["org_id"]
isOneToOne: false
      referencedRelation: "organizations"
      referencedColumns: ["id"]
    }
                  ]
                },"exemplars": {
                  Row: {
                    "dataset_version_id": string,"human_reviewed": boolean,"id": string,"locale": string,"payload": NonNullable<Json>,"role_family": string,"tags": (string)[],"task": string
                  }
                  ComputedFields: never
                  Insert: {
                    "dataset_version_id": string,"human_reviewed"?: boolean,"id"?: string,"locale": string,"payload": NonNullable<Json>,"role_family": string,"tags"?: (string)[],"task": string
                  }
                  Update: {
                    "dataset_version_id"?: string,"human_reviewed"?: boolean,"id"?: string,"locale"?: string,"payload"?: NonNullable<Json>,"role_family"?: string,"tags"?: (string)[],"task"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "exemplars_dataset_version_id_fkey"
      columns: ["dataset_version_id"]
isOneToOne: false
      referencedRelation: "dataset_versions"
      referencedColumns: ["id"]
    }
                  ]
                },"identity_records": {
                  Row: {
                    "display_order": string,"is_mononym": boolean,"legal_name": string,"legal_name_key": string,"name_parts": NonNullable<Json>,"preferred_name": string | null,"updated_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "display_order"?: string,"is_mononym"?: boolean,"legal_name": string,"legal_name_key": string,"name_parts"?: NonNullable<Json>,"preferred_name"?: string | null,"updated_at"?: string,"user_id": string
                  }
                  Update: {
                    "display_order"?: string,"is_mononym"?: boolean,"legal_name"?: string,"legal_name_key"?: string,"name_parts"?: NonNullable<Json>,"preferred_name"?: string | null,"updated_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "identity_records_user_id_fkey"
      columns: ["user_id"]
isOneToOne: true
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"identity_representations": {
                  Row: {
                    "ai_operation_id": string | null,"approved_at": string | null,"created_at": string,"id": string,"kind": Database["public"]['Enums']["rep_kind"],"source": Database["public"]['Enums']["rep_source"],"status": Database["public"]['Enums']["rep_status"],"transformations": NonNullable<Json>,"user_id": string,"value": string,"warnings": NonNullable<Json>
                  }
                  ComputedFields: never
                  Insert: {
                    "ai_operation_id"?: string | null,"approved_at"?: string | null,"created_at"?: string,"id"?: string,"kind": Database["public"]['Enums']["rep_kind"],"source": Database["public"]['Enums']["rep_source"],"status"?: Database["public"]['Enums']["rep_status"],"transformations"?: NonNullable<Json>,"user_id": string,"value": string,"warnings"?: NonNullable<Json>
                  }
                  Update: {
                    "ai_operation_id"?: string | null,"approved_at"?: string | null,"created_at"?: string,"id"?: string,"kind"?: Database["public"]['Enums']["rep_kind"],"source"?: Database["public"]['Enums']["rep_source"],"status"?: Database["public"]['Enums']["rep_status"],"transformations"?: NonNullable<Json>,"user_id"?: string,"value"?: string,"warnings"?: NonNullable<Json>
                  }
                  Relationships: [
                    {
      foreignKeyName: "identity_representations_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "identity_records"
      referencedColumns: ["user_id"]
    }
                  ]
                },"interview_guides": {
                  Row: {
                    "created_at": string,"created_by": string | null,"evaluation_id": string,"operation_id": string | null,"org_id": string,"questions": NonNullable<Json>
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"created_by"?: string | null,"evaluation_id": string,"operation_id"?: string | null,"org_id": string,"questions": NonNullable<Json>
                  }
                  Update: {
                    "created_at"?: string,"created_by"?: string | null,"evaluation_id"?: string,"operation_id"?: string | null,"org_id"?: string,"questions"?: NonNullable<Json>
                  }
                  Relationships: [
                    {
      foreignKeyName: "interview_guides_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "interview_guides_evaluation_id_fkey"
      columns: ["evaluation_id"]
isOneToOne: true
      referencedRelation: "evaluations"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "interview_guides_operation_id_fkey"
      columns: ["operation_id"]
isOneToOne: false
      referencedRelation: "ai_operations"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "interview_guides_org_id_fkey"
      columns: ["org_id"]
isOneToOne: false
      referencedRelation: "organizations"
      referencedColumns: ["id"]
    }
                  ]
                },"item_responses": {
                  Row: {
                    "attempt_id": string,"id": string,"item_id": string,"revision": number,"selected_option_ids": (string)[] | null,"text_value": string | null,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "attempt_id": string,"id"?: string,"item_id": string,"revision"?: number,"selected_option_ids"?: (string)[] | null,"text_value"?: string | null,"updated_at"?: string
                  }
                  Update: {
                    "attempt_id"?: string,"id"?: string,"item_id"?: string,"revision"?: number,"selected_option_ids"?: (string)[] | null,"text_value"?: string | null,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "item_responses_attempt_id_fkey"
      columns: ["attempt_id"]
isOneToOne: false
      referencedRelation: "assessment_attempts"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "item_responses_item_id_fkey"
      columns: ["item_id"]
isOneToOne: false
      referencedRelation: "assessment_items"
      referencedColumns: ["id"]
    }
                  ]
                },"opportunities": {
                  Row: {
                    "compensation_text": string | null,"conditions_text": string | null,"created_at": string,"created_by": string,"current_assessment_version_id": string | null,"current_requirement_set_id": string | null,"department": string | null,"description_lang": string | null,"description_raw": string,"employment_type": string,"id": string,"location_text": string | null,"org_id": string,"role_family": string,"status": Database["public"]['Enums']["opportunity_status"],"title": string,"updated_at": string,"work_style": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "compensation_text"?: string | null,"conditions_text"?: string | null,"created_at"?: string,"created_by": string,"current_assessment_version_id"?: string | null,"current_requirement_set_id"?: string | null,"department"?: string | null,"description_lang"?: string | null,"description_raw": string,"employment_type": string,"id"?: string,"location_text"?: string | null,"org_id": string,"role_family"?: string,"status"?: Database["public"]['Enums']["opportunity_status"],"title": string,"updated_at"?: string,"work_style"?: string | null
                  }
                  Update: {
                    "compensation_text"?: string | null,"conditions_text"?: string | null,"created_at"?: string,"created_by"?: string,"current_assessment_version_id"?: string | null,"current_requirement_set_id"?: string | null,"department"?: string | null,"description_lang"?: string | null,"description_raw"?: string,"employment_type"?: string,"id"?: string,"location_text"?: string | null,"org_id"?: string,"role_family"?: string,"status"?: Database["public"]['Enums']["opportunity_status"],"title"?: string,"updated_at"?: string,"work_style"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "opportunities_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "opportunities_current_set_fk"
      columns: ["current_requirement_set_id"]
isOneToOne: false
      referencedRelation: "requirement_sets"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "opportunities_current_version_fk"
      columns: ["current_assessment_version_id"]
isOneToOne: false
      referencedRelation: "assessment_versions"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "opportunities_org_id_fkey"
      columns: ["org_id"]
isOneToOne: false
      referencedRelation: "organizations"
      referencedColumns: ["id"]
    }
                  ]
                },"organization_members": {
                  Row: {
                    "created_at": string,"org_id": string,"role": Database["public"]['Enums']["org_role"],"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"org_id": string,"role": Database["public"]['Enums']["org_role"],"user_id": string
                  }
                  Update: {
                    "created_at"?: string,"org_id"?: string,"role"?: Database["public"]['Enums']["org_role"],"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "organization_members_org_id_fkey"
      columns: ["org_id"]
isOneToOne: false
      referencedRelation: "organizations"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "organization_members_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"organizations": {
                  Row: {
                    "created_at": string,"created_by": string,"description": string | null,"id": string,"industry": string | null,"is_demo": boolean,"name": string,"name_ja": string | null,"plan": string,"size_band": string | null,"updated_at": string,"website": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"created_by": string,"description"?: string | null,"id"?: string,"industry"?: string | null,"is_demo"?: boolean,"name": string,"name_ja"?: string | null,"plan"?: string,"size_band"?: string | null,"updated_at"?: string,"website"?: string | null
                  }
                  Update: {
                    "created_at"?: string,"created_by"?: string,"description"?: string | null,"id"?: string,"industry"?: string | null,"is_demo"?: boolean,"name"?: string,"name_ja"?: string | null,"plan"?: string,"size_band"?: string | null,"updated_at"?: string,"website"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "organizations_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"product_events": {
                  Row: {
                    "created_at": string,"id": number,"name": string,"org_id": string | null,"props": NonNullable<Json>,"role": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"id"?: never,"name": string,"org_id"?: string | null,"props"?: NonNullable<Json>,"role"?: string | null
                  }
                  Update: {
                    "created_at"?: string,"id"?: never,"name"?: string,"org_id"?: string | null,"props"?: NonNullable<Json>,"role"?: string | null
                  }
                  Relationships: [
                    
                  ]
                },"profiles": {
                  Row: {
                    "account_type": Database["public"]['Enums']["account_type"],"created_at": string,"deactivated_at": string | null,"deleted_at": string | null,"display_name": string | null,"id": string,"is_demo": boolean,"ui_locale": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "account_type": Database["public"]['Enums']["account_type"],"created_at"?: string,"deactivated_at"?: string | null,"deleted_at"?: string | null,"display_name"?: string | null,"id": string,"is_demo"?: boolean,"ui_locale"?: string,"updated_at"?: string
                  }
                  Update: {
                    "account_type"?: Database["public"]['Enums']["account_type"],"created_at"?: string,"deactivated_at"?: string | null,"deleted_at"?: string | null,"display_name"?: string | null,"id"?: string,"is_demo"?: boolean,"ui_locale"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    
                  ]
                },"rate_limit_buckets": {
                  Row: {
                    "count": number,"key": string,"window_start": string
                  }
                  ComputedFields: never
                  Insert: {
                    "count"?: number,"key": string,"window_start": string
                  }
                  Update: {
                    "count"?: number,"key"?: string,"window_start"?: string
                  }
                  Relationships: [
                    
                  ]
                },"requirement_sets": {
                  Row: {
                    "analysis_summary": Json | null,"approved_at": string | null,"approved_by": string | null,"created_at": string,"id": string,"opportunity_id": string,"org_id": string,"source_operation_id": string | null,"status": Database["public"]['Enums']["set_status"],"version": number
                  }
                  ComputedFields: never
                  Insert: {
                    "analysis_summary"?: Json | null,"approved_at"?: string | null,"approved_by"?: string | null,"created_at"?: string,"id"?: string,"opportunity_id": string,"org_id": string,"source_operation_id"?: string | null,"status"?: Database["public"]['Enums']["set_status"],"version": number
                  }
                  Update: {
                    "analysis_summary"?: Json | null,"approved_at"?: string | null,"approved_by"?: string | null,"created_at"?: string,"id"?: string,"opportunity_id"?: string,"org_id"?: string,"source_operation_id"?: string | null,"status"?: Database["public"]['Enums']["set_status"],"version"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "requirement_sets_approved_by_fkey"
      columns: ["approved_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "requirement_sets_opportunity_id_fkey"
      columns: ["opportunity_id"]
isOneToOne: false
      referencedRelation: "opportunities"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "requirement_sets_org_id_fkey"
      columns: ["org_id"]
isOneToOne: false
      referencedRelation: "organizations"
      referencedColumns: ["id"]
    }
                  ]
                },"requirements": {
                  Row: {
                    "ai_classification": Database["public"]['Enums']["req_classification"] | null,"ai_confidence": Database["public"]['Enums']["confidence_level"] | null,"ai_flags": (string)[],"ai_rationale": Json | null,"ai_suggested_method": Json | null,"category": Database["public"]['Enums']["req_category"],"clarification_question": Json | null,"employer_decision": Database["public"]['Enums']["req_decision"] | null,"employer_note": string | null,"final_classification": Database["public"]['Enums']["req_classification"] | null,"id": string,"ord": number,"origin": string,"original_text": string,"set_id": string,"source_span": unknown
                  }
                  ComputedFields: never
                  Insert: {
                    "ai_classification"?: Database["public"]['Enums']["req_classification"] | null,"ai_confidence"?: Database["public"]['Enums']["confidence_level"] | null,"ai_flags"?: (string)[],"ai_rationale"?: Json | null,"ai_suggested_method"?: Json | null,"category": Database["public"]['Enums']["req_category"],"clarification_question"?: Json | null,"employer_decision"?: Database["public"]['Enums']["req_decision"] | null,"employer_note"?: string | null,"final_classification"?: Database["public"]['Enums']["req_classification"] | null,"id"?: string,"ord": number,"origin"?: string,"original_text": string,"set_id": string,"source_span"?: unknown
                  }
                  Update: {
                    "ai_classification"?: Database["public"]['Enums']["req_classification"] | null,"ai_confidence"?: Database["public"]['Enums']["confidence_level"] | null,"ai_flags"?: (string)[],"ai_rationale"?: Json | null,"ai_suggested_method"?: Json | null,"category"?: Database["public"]['Enums']["req_category"],"clarification_question"?: Json | null,"employer_decision"?: Database["public"]['Enums']["req_decision"] | null,"employer_note"?: string | null,"final_classification"?: Database["public"]['Enums']["req_classification"] | null,"id"?: string,"ord"?: number,"origin"?: string,"original_text"?: string,"set_id"?: string,"source_span"?: unknown
                  }
                  Relationships: [
                    {
      foreignKeyName: "requirements_set_id_fkey"
      columns: ["set_id"]
isOneToOne: false
      referencedRelation: "requirement_sets"
      referencedColumns: ["id"]
    }
                  ]
                },"review_evidence_views": {
                  Row: {
                    "competency_id": string,"evaluation_id": string,"id": string,"reviewer_id": string,"viewed_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "competency_id": string,"evaluation_id": string,"id"?: string,"reviewer_id": string,"viewed_at"?: string
                  }
                  Update: {
                    "competency_id"?: string,"evaluation_id"?: string,"id"?: string,"reviewer_id"?: string,"viewed_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "review_evidence_views_competency_id_fkey"
      columns: ["competency_id"]
isOneToOne: false
      referencedRelation: "competencies"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "review_evidence_views_evaluation_id_fkey"
      columns: ["evaluation_id"]
isOneToOne: false
      referencedRelation: "evaluations"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "review_evidence_views_reviewer_id_fkey"
      columns: ["reviewer_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"review_requests": {
                  Row: {
                    "application_id": string,"created_at": string,"id": string,"reason": string,"requested_by": string,"resolution_note": string | null,"resolved_at": string | null,"resolved_by": string | null,"status": Database["public"]['Enums']["review_req_status"]
                  }
                  ComputedFields: never
                  Insert: {
                    "application_id": string,"created_at"?: string,"id"?: string,"reason": string,"requested_by": string,"resolution_note"?: string | null,"resolved_at"?: string | null,"resolved_by"?: string | null,"status"?: Database["public"]['Enums']["review_req_status"]
                  }
                  Update: {
                    "application_id"?: string,"created_at"?: string,"id"?: string,"reason"?: string,"requested_by"?: string,"resolution_note"?: string | null,"resolved_at"?: string | null,"resolved_by"?: string | null,"status"?: Database["public"]['Enums']["review_req_status"]
                  }
                  Relationships: [
                    {
      foreignKeyName: "review_requests_application_id_fkey"
      columns: ["application_id"]
isOneToOne: false
      referencedRelation: "applications"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "review_requests_requested_by_fkey"
      columns: ["requested_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "review_requests_resolved_by_fkey"
      columns: ["resolved_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"rubric_criteria": {
                  Row: {
                    "description": NonNullable<Json>,"id": string,"item_id": string,"key": string,"levels": NonNullable<Json>,"max_score": number
                  }
                  ComputedFields: never
                  Insert: {
                    "description": NonNullable<Json>,"id"?: string,"item_id": string,"key": string,"levels": NonNullable<Json>,"max_score"?: number
                  }
                  Update: {
                    "description"?: NonNullable<Json>,"id"?: string,"item_id"?: string,"key"?: string,"levels"?: NonNullable<Json>,"max_score"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "rubric_criteria_item_id_fkey"
      columns: ["item_id"]
isOneToOne: false
      referencedRelation: "assessment_items"
      referencedColumns: ["id"]
    }
                  ]
                },"share_links": {
                  Row: {
                    "code_hash": string,"code_hint": string,"created_at": string,"created_by": string,"expires_at": string | null,"id": string,"opportunity_id": string,"org_id": string,"revoked_at": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "code_hash": string,"code_hint": string,"created_at"?: string,"created_by": string,"expires_at"?: string | null,"id"?: string,"opportunity_id": string,"org_id": string,"revoked_at"?: string | null
                  }
                  Update: {
                    "code_hash"?: string,"code_hint"?: string,"created_at"?: string,"created_by"?: string,"expires_at"?: string | null,"id"?: string,"opportunity_id"?: string,"org_id"?: string,"revoked_at"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "share_links_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "share_links_opportunity_id_fkey"
      columns: ["opportunity_id"]
isOneToOne: false
      referencedRelation: "opportunities"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "share_links_org_id_fkey"
      columns: ["org_id"]
isOneToOne: false
      referencedRelation: "organizations"
      referencedColumns: ["id"]
    }
                  ]
                },"student_education": {
                  Row: {
                    "degree_level": string | null,"end_month": string | null,"id": string,"institution": string,"is_current": boolean,"ord": number,"program": string | null,"start_month": string | null,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "degree_level"?: string | null,"end_month"?: string | null,"id"?: string,"institution": string,"is_current"?: boolean,"ord"?: number,"program"?: string | null,"start_month"?: string | null,"user_id": string
                  }
                  Update: {
                    "degree_level"?: string | null,"end_month"?: string | null,"id"?: string,"institution"?: string,"is_current"?: boolean,"ord"?: number,"program"?: string | null,"start_month"?: string | null,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "student_education_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "student_profiles"
      referencedColumns: ["user_id"]
    }
                  ]
                },"student_experience": {
                  Row: {
                    "description": string | null,"end_month": string | null,"id": string,"is_current": boolean,"ord": number,"organization": string,"role_title": string,"start_month": string | null,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "description"?: string | null,"end_month"?: string | null,"id"?: string,"is_current"?: boolean,"ord"?: number,"organization": string,"role_title": string,"start_month"?: string | null,"user_id": string
                  }
                  Update: {
                    "description"?: string | null,"end_month"?: string | null,"id"?: string,"is_current"?: boolean,"ord"?: number,"organization"?: string,"role_title"?: string,"start_month"?: string | null,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "student_experience_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "student_profiles"
      referencedColumns: ["user_id"]
    }
                  ]
                },"student_languages": {
                  Row: {
                    "certificate_level": string | null,"certificate_name": string | null,"id": string,"language_code": string,"self_level": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "certificate_level"?: string | null,"certificate_name"?: string | null,"id"?: string,"language_code": string,"self_level": string,"user_id": string
                  }
                  Update: {
                    "certificate_level"?: string | null,"certificate_name"?: string | null,"id"?: string,"language_code"?: string,"self_level"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "student_languages_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "student_profiles"
      referencedColumns: ["user_id"]
    }
                  ]
                },"student_profiles": {
                  Row: {
                    "headline": string | null,"location_city": string | null,"skills": (string)[],"summary": string | null,"updated_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "headline"?: string | null,"location_city"?: string | null,"skills"?: (string)[],"summary"?: string | null,"updated_at"?: string,"user_id": string
                  }
                  Update: {
                    "headline"?: string | null,"location_city"?: string | null,"skills"?: (string)[],"summary"?: string | null,"updated_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "student_profiles_user_id_fkey"
      columns: ["user_id"]
isOneToOne: true
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                }
          }
          Views: {
            [_ in never]: never
          }
          Functions: {
            "application_transition_allowed":
{ Args: { "p_from": Database["public"]['Enums']["application_status"],"p_to": Database["public"]['Enums']["application_status"] }; Returns: boolean
                           },
"approve_requirement_set":
{ Args: { "p_set": string }; Returns: string
                           },
"assert_org_member":
{ Args: { "p_org": string }; Returns: undefined
                           },
"complete_human_review":
{ Args: { "p_attested": boolean,"p_eval": string,"p_summary": string }; Returns: undefined
                           },
"confirm_criterion":
{ Args: { "p_eval": string,"p_note": string,"p_reason_code": string,"p_score": string }; Returns: undefined
                           },
"create_organization":
{ Args: { "p_name": string,"p_name_ja"?: string,"p_website"?: string }; Returns: string
                           },
"create_review_request":
{ Args: { "p_application": string,"p_reason": string }; Returns: string
                           },
"demo_act_as":
{ Args: { "p_uid": string }; Returns: undefined
                           },
"demo_reset":
{ Args: { "p_password": string,"p_payload": Json }; Returns: Json
                           },
"eval_for_review":
{ Args: { "p_eval": string }; Returns: {
              "attempt_id": string,
"completed_at": string | null,
"created_at": string,
"exemplar_set_id": string | null,
"human_review_attested": boolean,
"human_review_completed_at": string | null,
"human_review_completed_by": string | null,
"human_review_summary": string | null,
"id": string,
"model": string | null,
"needs_human_review": boolean,
"org_id": string,
"prompt_version": string | null,
"review_reasons": (string)[],
"status": Database["public"]['Enums']["eval_status"]
            }
                          SetofOptions: {
        from: "*"
        to: "evaluations"
        isOneToOne: true
        isSetofReturn: false
      } },
"evaluation_org":
{ Args: { "p_eval": string }; Returns: string
                           },
"evaluation_released_to_me":
{ Args: { "p_eval": string }; Returns: boolean
                           },
"expire_attempts":
{ Args: Record<PropertyKey, never>; Returns: number
                           },
"grant_application_consents":
{ Args: { "p_application": string,"p_kinds": (Database["public"]['Enums']["consent_kind"])[],"p_policy_version": string }; Returns: undefined
                           },
"grant_consent":
{ Args: { "p_context"?: Json,"p_kind": Database["public"]['Enums']["consent_kind"],"p_policy_version": string }; Returns: string
                           },
"is_admin":
{ Args: Record<PropertyKey, never>; Returns: boolean
                           },
"is_localized":
{ Args: { "j": Json }; Returns: boolean
                           },
"is_org_member":
{ Args: { "p_org": string }; Returns: boolean
                           },
"is_org_owner":
{ Args: { "p_org": string }; Returns: boolean
                           },
"is_student":
{ Args: Record<PropertyKey, never>; Returns: boolean
                           },
"item_org":
{ Args: { "p_item": string }; Returns: string
                           },
"mark_evaluation":
{ Args: { "p_eval": string,"p_reasons": (string)[],"p_status": Database["public"]['Enums']["eval_status"] }; Returns: undefined
                           },
"opportunity_transition_allowed":
{ Args: { "p_from": Database["public"]['Enums']["opportunity_status"],"p_to": Database["public"]['Enums']["opportunity_status"] }; Returns: boolean
                           },
"override_criterion":
{ Args: { "p_eval": string,"p_new": number,"p_reason": string,"p_score": string }; Returns: string
                           },
"publish_assessment_version":
{ Args: { "p_hash": string,"p_version": string }; Returns: string
                           },
"purge_allowed":
{ Args: Record<PropertyKey, never>; Returns: boolean
                           },
"rate_limit_cleanup":
{ Args: Record<PropertyKey, never>; Returns: number
                           },
"rate_limit_hit":
{ Args: { "p_key": string,"p_max": number,"p_window_seconds": number }; Returns: {
              "allowed": boolean,"current_count": number,"retry_after_seconds": number
            }[]
                           },
"record_competency_review":
{ Args: { "p_competency": string,"p_eval": string,"p_note": string,"p_outcome": string }; Returns: undefined
                           },
"record_evidence_view":
{ Args: { "p_competency": string,"p_eval": string }; Returns: undefined
                           },
"record_product_event":
{ Args: { "p_name": string,"p_org": string,"p_props": Json,"p_role": string }; Returns: undefined
                           },
"requirement_is_flagged":
{ Args: { "p_flags": (string)[] }; Returns: boolean
                           },
"resolve_review_request":
{ Args: { "p_note": string,"p_request": string }; Returns: undefined
                           },
"review_remaining":
{ Args: { "p_eval": string }; Returns: {
              "unresolved_criteria": (string)[],"unreviewed_competencies": (string)[]
            }[]
                           },
"save_response":
{ Args: { "p_attempt": string,"p_item": string,"p_revision": number,"p_selected": (string)[],"p_text": string }; Returns: {
              "revision": number,"saved_at": string
            }[]
                           },
"set_application_status":
{ Args: { "p_application": string,"p_note": string,"p_to": Database["public"]['Enums']["application_status"] }; Returns: undefined
                           },
"set_org":
{ Args: { "p_set": string }; Returns: string
                           },
"set_time_accommodation":
{ Args: { "p_application": string,"p_pct": number }; Returns: undefined
                           },
"start_application":
{ Args: { "p_code_hash": string }; Returns: {
              "application_id": string,"created": boolean
            }[]
                           },
"start_attempt":
{ Args: { "p_application": string }; Returns: string
                           } |
{ Args: { "p_application": string,"p_pledge_version": string }; Returns: string
                           },
"store_analysis":
{ Args: { "p_competencies": Json,"p_operation": string,"p_opportunity": string,"p_requirements": Json,"p_summary": Json }; Returns: string
                           },
"store_assessment_draft":
{ Args: { "p_operation": string,"p_opportunity": string,"p_payload": Json,"p_time_limit": number }; Returns: string
                           },
"store_competency_results":
{ Args: { "p_eval": string,"p_results": Json }; Returns: undefined
                           },
"store_evaluation":
{ Args: { "p_eval": string,"p_model": string,"p_needs_review": boolean,"p_prompt_version": string,"p_reasons": (string)[],"p_results": Json,"p_scores": Json,"p_status": Database["public"]['Enums']["eval_status"] }; Returns: undefined
                           },
"submit_application":
{ Args: { "p_application": string }; Returns: string
                           },
"submit_attempt":
{ Args: { "p_attempt": string }; Returns: Database["public"]['Enums']["attempt_status"]
                           },
"update_application_draft":
{ Args: { "p_application": string,"p_motivation": string }; Returns: undefined
                           },
"version_org":
{ Args: { "p_version": string }; Returns: string
                           },
"withdraw_application":
{ Args: { "p_application": string,"p_note": string }; Returns: undefined
                           },
"withdraw_consent":
{ Args: { "p_id": string }; Returns: undefined
                           },
"write_audit":
{ Args: { "p_action": string,"p_actor"?: string,"p_actor_role"?: string,"p_correlation_id"?: string,"p_metadata"?: Json,"p_org": string,"p_subject_id": string,"p_subject_type": string }; Returns: undefined
                           }
          }
          Enums: {
            "account_type": "student"|"employer"|"admin","ai_op_kind": "job_analysis"|"assessment_generation"|"item_regeneration"|"response_evaluation"|"katakana_suggestion"|"interview_guide","ai_op_status": "queued"|"running"|"succeeded"|"failed"|"cancelled","application_status": "draft"|"submitted"|"under_review"|"info_requested"|"interview_invited"|"declined"|"withdrawn","attempt_status": "in_progress"|"submitted"|"expired_submitted","competency_level": "demonstrated"|"partially_demonstrated"|"not_demonstrated"|"insufficient_evidence","competency_type": "technical"|"communication"|"language"|"judgment"|"domain","confidence_level": "high"|"medium"|"low","consent_kind": "terms"|"privacy"|"share_with_employer"|"ai_assisted_evaluation","eval_status": "queued"|"running"|"completed"|"partial"|"failed","item_type": "single_choice"|"multi_choice"|"short_text"|"long_text","opportunity_status": "draft"|"requirements_review"|"requirements_approved"|"assessment_draft"|"published"|"closed","org_role": "owner"|"recruiter","rep_kind": "nfc"|"fullwidth"|"halfwidth"|"ascii_folded"|"katakana"|"hiragana"|"custom","rep_source": "deterministic"|"ai_suggested"|"user_entered","rep_status": "suggested"|"approved"|"rejected","req_category": "technical_skill"|"communication"|"language"|"certification"|"education"|"experience"|"safety"|"regulatory"|"physical"|"work_condition"|"other","req_classification": "essential"|"preferred"|"unclear","req_decision": "keep_as_requirement"|"assess_instead"|"make_preferred"|"remove","review_req_status": "open"|"resolved","score_source": "deterministic"|"ai"|"human_override","set_status": "draft"|"approved"|"superseded","version_status": "draft"|"published"|"retired"
          }
          CompositeTypes: {
            [_ in never]: never
          }
        }
}

type DatabaseWithoutInternals = Omit<Database, '__InternalSupabase'>

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
  ? (DefaultSchema["Tables"] & DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
      Row: infer R
    }
    ? R
    : never
  : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
  ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
      Insert: infer I
    }
    ? I
    : never
  : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
  ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
      Update: infer U
    }
    ? U
    : never
  : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never
> = DefaultSchemaEnumNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
  ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
  : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never
> = PublicCompositeTypeNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
  ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
  : never

export const Constants = {
  "graphql_public": {
          Enums: {
            
          }
        },"public": {
          Enums: {
            "account_type": ["student", "employer", "admin"],"ai_op_kind": ["job_analysis", "assessment_generation", "item_regeneration", "response_evaluation", "katakana_suggestion", "interview_guide"],"ai_op_status": ["queued", "running", "succeeded", "failed", "cancelled"],"application_status": ["draft", "submitted", "under_review", "info_requested", "interview_invited", "declined", "withdrawn"],"attempt_status": ["in_progress", "submitted", "expired_submitted"],"competency_level": ["demonstrated", "partially_demonstrated", "not_demonstrated", "insufficient_evidence"],"competency_type": ["technical", "communication", "language", "judgment", "domain"],"confidence_level": ["high", "medium", "low"],"consent_kind": ["terms", "privacy", "share_with_employer", "ai_assisted_evaluation"],"eval_status": ["queued", "running", "completed", "partial", "failed"],"item_type": ["single_choice", "multi_choice", "short_text", "long_text"],"opportunity_status": ["draft", "requirements_review", "requirements_approved", "assessment_draft", "published", "closed"],"org_role": ["owner", "recruiter"],"rep_kind": ["nfc", "fullwidth", "halfwidth", "ascii_folded", "katakana", "hiragana", "custom"],"rep_source": ["deterministic", "ai_suggested", "user_entered"],"rep_status": ["suggested", "approved", "rejected"],"req_category": ["technical_skill", "communication", "language", "certification", "education", "experience", "safety", "regulatory", "physical", "work_condition", "other"],"req_classification": ["essential", "preferred", "unclear"],"req_decision": ["keep_as_requirement", "assess_instead", "make_preferred", "remove"],"review_req_status": ["open", "resolved"],"score_source": ["deterministic", "ai", "human_override"],"set_status": ["draft", "approved", "superseded"],"version_status": ["draft", "published", "retired"]
          }
        }
} as const
