-- Upgrade the shipped Tool Lab question without replacing edited content.
update public.tool_learning_contents
set definition = definition || jsonb_build_object(
  'question', replace(definition->>'question', 'LERVIA{', 'STUDY{'),
  'answer', replace(definition->>'answer', 'LERVIA{', 'STUDY{')
)
where id = 20 and definition->>'answer' = 'LERVIA{print_18_12}'
  and definition->>'question' like '%LERVIA{%';

