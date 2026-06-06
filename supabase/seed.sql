insert into public.supplement_catalog (slug, title, category, metadata)
values
  ('vitamin-d3', 'Vitamina D3', 'supplement', '{"focus":["imunidade","densidade óssea"],"default_form":"capsule"}'),
  ('methyl-b12', 'Metilcobalamina B12', 'supplement', '{"focus":["cognição","energia"],"default_form":"sublingual"}')
on conflict (slug) do update
set title = excluded.title,
    category = excluded.category,
    metadata = excluded.metadata,
    active = true;

insert into public.herbal_catalog (slug, title, metadata)
values
  ('camapu', 'Camapu', '{"eras":["50+"],"targets":["memória","brain fog"]}'),
  ('ginkgo-biloba', 'Ginkgo Biloba', '{"eras":["40+"],"targets":["circulação cerebral","atenção"]}'),
  ('alecrim', 'Alecrim', '{"eras":["all"],"targets":["rotina antioxidante","foco"]}'),
  ('pata-de-vaca', 'Pata-de-Vaca', '{"eras":["all"],"targets":["glicemia"]}')
on conflict (slug) do update
set title = excluded.title,
    metadata = excluded.metadata,
    active = true;

insert into public.drug_herb_interactions (herb_slug, medication_name, severity, rationale, action, metadata)
values
  ('ginkgo-biloba', 'warfarin', 'critical', 'Risco aumentado de sangramento com anticoagulantes.', 'Bloquear sugestão e exigir revisão profissional.', '{"class":"anticoagulant"}'),
  ('pata-de-vaca', 'metformin', 'warning', 'Pode potencializar o efeito hipoglicemiante.', 'Emitir alerta e exigir revisão.', '{"class":"antidiabetic"}'),
  ('camapu', 'losartan', 'warning', 'Pode somar efeito hipotensor em usuários sensíveis.', 'Emitir alerta e reduzir prioridade.', '{"class":"antihypertensive"}')
on conflict (herb_slug, medication_name) do update
set severity = excluded.severity,
    rationale = excluded.rationale,
    action = excluded.action,
    metadata = excluded.metadata;

insert into public.protocol_rulesets (
  tenant_id,
  profile_id,
  layer,
  slug,
  version,
  name,
  summary,
  ruleset_json,
  is_active
)
values
  (
    null,
    null,
    'core_method',
    'peso-core',
    1,
    'Método P.E.S.O.',
    'Controle glicêmico, proteínas limpas e bloqueio de alho/cebola.',
    '{
      "eligibility":{"required_symptoms":[],"blocked_symptoms":[]},
      "constraints":{
        "nutritional_rules":{
          "glycemic_control":true,
          "meal_sequence":["Fibras","Proteínas/Gorduras","Carboidratos"],
          "required_foods":["proteínas limpas","açafrão","alecrim"],
          "blocked_foods":["ultraprocessados"],
          "blocked_ingredients":["alho","cebola"]
        },
        "supplement_rules":[],
        "scheduling_rules":{"hydration_boost_ml":0,"downgrade_on_low_sleep":true,"downgrade_on_high_fatigue":true},
        "safety_flags":["glucose_stability"]
      }
    }'::jsonb,
    true
  ),
  (
    null,
    null,
    'detox_layer',
    'detox-crucifero',
    1,
    'Detox Crucífero',
    'Vegetais crucíferos, folhas verdes e atenção à homocisteína.',
    '{
      "eligibility":{"required_symptoms":[],"blocked_symptoms":[]},
      "constraints":{
        "nutritional_rules":{
          "glycemic_control":false,
          "meal_sequence":["Fibras","Proteínas/Gorduras","Carboidratos"],
          "required_foods":["brócolis","rúcula","couve"],
          "blocked_foods":[],
          "blocked_ingredients":[]
        },
        "supplement_rules":[
          {
            "slug":"alecrim",
            "title":"Alecrim",
            "category":"tea",
            "description":"Apoio antioxidante leve para rotina inflamatória.",
            "target_symptoms":["brain fog","fadiga"],
            "target_biomarkers":["homocysteine"],
            "contraindications":[]
          }
        ],
        "scheduling_rules":{"hydration_boost_ml":250,"downgrade_on_low_sleep":true,"downgrade_on_high_fatigue":true},
        "safety_flags":["detox_watch"]
      }
    }'::jsonb,
    true
  ),
  (
    null,
    null,
    'biohack_layer',
    'blueprint-natural',
    1,
    'Blueprint Natural',
    'Longevidade com fitoterapia de precisão e densidade nutricional.',
    '{
      "eligibility":{"min_age":18,"required_symptoms":[],"blocked_symptoms":[]},
      "constraints":{
        "nutritional_rules":{
          "glycemic_control":false,
          "meal_sequence":["Fibras","Proteínas/Gorduras","Carboidratos"],
          "required_foods":["polifenóis"],
          "blocked_foods":[],
          "blocked_ingredients":[]
        },
        "supplement_rules":[
          {
            "slug":"camapu",
            "title":"Camapu",
            "category":"herbal",
            "description":"Suporte cognitivo e recuperação.",
            "min_age":45,
            "target_symptoms":["lapsos de memória","brain fog"],
            "target_biomarkers":["vitamin_b12"],
            "contraindications":["hipotensão"]
          },
          {
            "slug":"ginkgo-biloba",
            "title":"Ginkgo Biloba",
            "category":"herbal",
            "description":"Apoio à atenção e microcirculação cerebral.",
            "min_age":40,
            "target_symptoms":["lapsos de memória","fadiga"],
            "target_biomarkers":[],
            "contraindications":["uso de anticoagulante"]
          }
        ],
        "scheduling_rules":{"hydration_boost_ml":250,"downgrade_on_low_sleep":true,"downgrade_on_high_fatigue":true},
        "safety_flags":["interaction_required"]
      }
    }'::jsonb,
    true
  )
on conflict on constraint protocol_rulesets_unique_version do nothing;
