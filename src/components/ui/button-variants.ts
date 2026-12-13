// Estilos do botão (estilo shadcn/ui, T046), num arquivo próprio para servir também a links com
// aparência de botão (ex.: "Novo grupo", T123). Cores pelos tokens de src/index.css.
// Regra da marca (docs/00-marca.md): o texto creme sobre o laranja tem contraste de 3,3:1, que só
// vale para texto GRANDE — por isso o botão principal usa ~19px em negrito.
import { cva } from 'class-variance-authority';

export const buttonVariants = cva(
  'inline-flex items-center justify-center gap-2 rounded-md font-bold transition-colors ' +
    'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 ' +
    'ring-offset-background disabled:pointer-events-none disabled:opacity-60',
  {
    variants: {
      variant: {
        primary: 'bg-primary text-primary-foreground hover:bg-primary/90',
        ghost: 'text-foreground hover:bg-secondary',
      },
      size: {
        default: 'h-12 px-6 text-[1.1875rem]', // 19px
        sm: 'h-9 px-3 text-sm',
      },
    },
    defaultVariants: { variant: 'primary', size: 'default' },
  },
);
