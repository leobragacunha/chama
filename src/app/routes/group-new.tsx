// Página "Novo grupo" (T055) — /grupos/novo. Referências: US2, FR-007, FR-008, FR-009,
// contracts/routes-and-functions.md. Teste: E2E em tests/e2e/create-group.spec.ts (T122).
//
// Mesmo padrão do cadastro (T046): validação no navegador com a regra do domínio
// (validateCreateGroup, T051) e, no envio, o que só o servidor sabe (ex.: modalidade indisponível)
// volta como DomainError e aparece no campo certo (formFeedback). As mensagens dos campos são as do
// formulário de GRUPO (groupFieldErrorMessages): o "nome" aqui é o do grupo, não o da pessoa.
//
// A modalidade vem do catálogo (useAvailableModalities): nada de futsal escrito aqui (princípio II).
// Escolhida num combobox com busca (shadcn/ui; ComboboxField). No MVP a lista tem uma opção só, que
// já vem escolhida.
//
// Depois de criar, vai para a página do grupo; o grupo já está no cache (useCreateGroup, T054).
import { useEffect, useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { Link, useNavigate } from 'react-router';
import { Button } from '@/components/ui/button';
import { ComboboxField, TextAreaField, TextField } from '@/app/components/FormFields';
import { formFeedback } from '@/app/forms/form-feedback';
import { domainResolver, showFeedback } from '@/app/forms/react-hook-form';
import { useAvailableModalities, useCreateGroup } from '@/app/hooks/useGroups';
import { groupPath, MY_GROUPS_PATH } from '@/app/routes/paths';
import {
  errorMessage,
  groupFieldErrorMessages,
  newGroupTexts,
  pageTitles,
} from '@/app/strings/pt-BR';
import { validateCreateGroup, type CreateGroupForm } from '@/domain/group/validation';

type NewGroupFields = Required<CreateGroupForm>;
const FIELDS = ['name', 'description', 'modalityId'] as const;

const newGroupResolver = domainResolver<NewGroupFields>(
  validateCreateGroup,
  FIELDS,
  groupFieldErrorMessages,
);

export function NewGroupPage() {
  const navigate = useNavigate();
  const modalities = useAvailableModalities();
  const createGroup = useCreateGroup();
  const [formError, setFormError] = useState<string | null>(null);
  const {
    control,
    register,
    handleSubmit,
    setError,
    setValue,
    getValues,
    formState: { errors, isSubmitting },
  } = useForm<NewGroupFields>({
    defaultValues: { name: '', description: '', modalityId: '' },
    resolver: newGroupResolver,
  });

  // Quando o catálogo chega, a primeira modalidade já vem escolhida (no MVP, a única).
  const firstModalityId = modalities.data?.[0]?.id;
  useEffect(() => {
    if (firstModalityId && getValues('modalityId') === '') {
      setValue('modalityId', firstModalityId);
    }
  }, [firstModalityId, getValues, setValue]);

  const onSubmit = async (values: NewGroupFields) => {
    setFormError(null);
    try {
      const group = await createGroup.mutateAsync(values);
      await navigate(groupPath(group.id));
    } catch (error) {
      const feedback = formFeedback(error, FIELDS, groupFieldErrorMessages);
      showFeedback(feedback, FIELDS, setError);
      setFormError(feedback.formError);
    }
  };

  const modalityOptions = (modalities.data ?? []).map((modality) => ({
    value: modality.id,
    label: modality.name,
  }));

  return (
    <main className="mx-auto flex max-w-md flex-col gap-6 p-6">
      <h1 className="text-3xl font-bold">{pageTitles.newGroup}</h1>

      {/* noValidate: as mensagens são as nossas, em pt-BR, e não as do navegador. */}
      <form
        noValidate
        onSubmit={(event) => void handleSubmit(onSubmit)(event)}
        className="flex flex-col gap-4"
      >
        <TextField
          label={newGroupTexts.name}
          hint={newGroupTexts.nameHint}
          error={errors.name?.message}
          {...register('name')}
        />
        <TextAreaField
          label={newGroupTexts.description}
          hint={newGroupTexts.descriptionHint}
          error={errors.description?.message}
          {...register('description')}
        />
        <Controller
          name="modalityId"
          control={control}
          render={({ field }) => (
            <ComboboxField
              label={newGroupTexts.modality}
              options={modalityOptions}
              value={field.value}
              onChange={field.onChange}
              onBlur={field.onBlur}
              ref={field.ref}
              disabled={!modalities.data}
              placeholder={
                modalities.data
                  ? newGroupTexts.modalityPlaceholder
                  : newGroupTexts.modalitiesLoading
              }
              searchPlaceholder={newGroupTexts.modalitySearch}
              emptyText={newGroupTexts.modalityNotFound}
              error={errors.modalityId?.message}
            />
          )}
        />

        {modalities.isError && (
          <p role="alert" className="text-sm font-medium text-destructive">
            {errorMessage(modalities.error)}
          </p>
        )}
        {formError && (
          <p role="alert" className="text-sm font-medium text-destructive">
            {formError}
          </p>
        )}

        <Button type="submit" disabled={isSubmitting || !modalities.data} className="mt-2">
          {newGroupTexts.submit}
        </Button>
      </form>

      <Link
        to={MY_GROUPS_PATH}
        className="text-center font-medium text-primary-text underline underline-offset-4"
      >
        {newGroupTexts.cancel}
      </Link>
    </main>
  );
}
