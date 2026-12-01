# Mi calendario 3.1

Calendario personal instalable (PWA), con caché mejorada para actualizar la aplicación sin quedarse mostrando una versión antigua., con almacenamiento local y sincronización opcional entre dispositivos.

## Funciones
- Calendario mensual con eventos visibles en cada día.
- Agenda completa y vista anual.
- Crear, editar y eliminar eventos.
- Marcar trabajos/tareas como completados.
- Buscador de eventos y notas.
- Exportar e importar copias JSON.
- Tema claro/oscuro.
- Almacenamiento local automático.
- PWA con caché para uso sin conexión.
- Sincronización opcional mediante Supabase (requiere configurar un proyecto gratuito).

## Ejecutar en local
1. Abre esta carpeta en Visual Studio Code.
2. Usa Live Server desde `index.html`.
3. No abras el HTML directamente como `file://`: la PWA y el Service Worker requieren `localhost` o HTTPS.

## Copias de seguridad
Pulsa el botón de flecha (⇧) de la barra superior. Descarga periódicamente una copia JSON y guárdala en un lugar seguro. Para recuperar datos, usa «Importar una copia». La importación combina los eventos y no elimina los que ya existan.

Los eventos se guardan en `localStorage` del navegador. Si cambias de ordenador o navegador, importa una copia o configura sincronización en la nube.

## Sincronización entre dispositivos con Supabase (opcional)
La sincronización es opcional. La aplicación no envía datos a ningún servidor hasta que configures Supabase, inicies sesión y pulses «Sincronizar ahora».

1. Crea un proyecto en https://supabase.com (el plan gratuito es suficiente para un uso personal moderado).
2. En Project Settings → API, copia Project URL y la clave pública (anon o publishable). Nunca pongas una `service_role` o clave secreta en una aplicación web.
3. En SQL Editor, ejecuta:

```sql
create table if not exists public.calendar_events (
  user_id uuid not null references auth.users(id) on delete cascade,
  event_id text not null,
  date text not null,
  title text not null default '',
  category text not null default 'other',
  note text not null default '',
  completed boolean not null default false,
  deleted boolean not null default false,
  updated_at timestamptz not null default now(),
  primary key (user_id, event_id)
);

alter table public.calendar_events enable row level security;

create policy "Users can read their own calendar events"
on public.calendar_events for select
to authenticated using (auth.uid() = user_id);

create policy "Users can insert their own calendar events"
on public.calendar_events for insert
to authenticated with check (auth.uid() = user_id);

create policy "Users can update their own calendar events"
on public.calendar_events for update
to authenticated using (auth.uid() = user_id)
with check (auth.uid() = user_id);
```

4. Abre el botón de nube (☁), introduce URL y clave pública.
5. Crea una cuenta con tu correo y contraseña. Si Supabase solicita verificar el correo, hazlo antes de iniciar sesión.
6. Inicia sesión y pulsa «Sincronizar ahora» en cada dispositivo.

La sincronización combina los eventos por identificador y fecha de modificación. Las eliminaciones se guardan como marcas de borrado para propagarse a otros dispositivos. La sesión se guarda en el navegador; cierra sesión desde la configuración de Supabase si utilizas un equipo compartido.

## Privacidad y límites
- Sin Supabase, los datos permanecen en el almacenamiento local de ese navegador.
- La clave pública de Supabase está diseñada para uso en cliente, pero la seguridad depende de las políticas RLS incluidas arriba. No uses nunca claves secretas.
- La sincronización necesita conexión a Internet.
- Mantén copias de seguridad periódicas: una copia local no sustituye a una copia externa.

## Publicar
Sube el contenido de esta carpeta a un repositorio de GitHub y activa Settings → Pages → Deploy from a branch. Usa la URL HTTPS generada para instalar la PWA.
