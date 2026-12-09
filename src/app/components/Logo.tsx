// Logo do Chama (docs/00-marca.md): `chama-logo.svg` no tema claro e `chama-logo-on-dark.svg` no
// escuro. Os SVGs são IMPORTADOS (o Vite os inclui no build com nome versionado; caminho errado
// quebra o build). A versão do outro tema fica com display:none, que também a tira da leitura de tela.
import logoOnDarkUrl from '../../../assets/logo/svg/chama-logo-on-dark.svg';
import logoUrl from '../../../assets/logo/svg/chama-logo.svg';
import { APP_NAME } from '@/app/strings/pt-BR';
import { cn } from '@/lib/utils';

/** `className` define a altura (ex.: "h-10"); a largura acompanha a proporção. */
export function Logo({ className }: { className?: string }) {
  return (
    <span className="inline-flex">
      <img src={logoUrl} alt={APP_NAME} className={cn('w-auto dark:hidden', className)} />
      <img
        src={logoOnDarkUrl}
        alt={APP_NAME}
        className={cn('hidden w-auto dark:block', className)}
      />
    </span>
  );
}
