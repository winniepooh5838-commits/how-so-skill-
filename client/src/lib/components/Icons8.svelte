<script lang="ts">
  interface Props {
    name: string;
    filled?: boolean;
    color?: string;
    size?: number;
    class?: string;
    alt?: string;
  }

  let {
    name,
    filled = false,
    color = 'e5e5e5',
    size = 18,
    class: className = '',
    alt = ''
  }: Props = $props();

  const style = $derived(filled ? 'ios-filled' : 'ios');
  const px = $derived(Math.max(24, size * 2));
  const cleanColor = $derived(color.replace('#', ''));
  const src = $derived(`https://img.icons8.com/${style}/${px}/${cleanColor}/${name}.png`);
</script>

<img
  {src}
  {alt}
  width={size}
  height={size}
  class={`inline-block shrink-0 object-contain select-none pointer-events-none ${className}`}
  loading="eager"
/>
