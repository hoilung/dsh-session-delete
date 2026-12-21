/**
 * Client half of the "Delete session" bundle.
 *
 * - Mounts the `sessionDelete` Remote namespace from a hand-written strict descriptor.
 * - Contributes a localized "删除会话 / Remove session" row to the workspace session menu
 *   (slot `sidebar.workspaces.session.menu.item`), rendered before the built-in Archive action.
 * - Replicates the built-in destructive menu-row styling (hover/focus fill, radius, spacing).
 * - Shows a self-contained confirmation dialog in `shell.overlay` before calling the Host remove.
 */
window.__ModuleLoader__.load({
  id: '@local/session-delete',
  factory(require) {
    const React = require('react')
    const z = require('zod')
    const h = React.createElement
    const NS = 'sessionDelete'

    // Minimal copy of createTypertRemoteInfo (dsh-typert-protocol/remote-info.ts).
    // Only `descriptors` is consumed when a Client mounts a contribution.
    function createTypertRemoteInfo(spec, zod) {
      const descriptors = []
      const methods = Object.create(null)
      for (const [endpoint, definition] of Object.entries(spec.methods)) {
        const separator = endpoint.indexOf('/')
        const namespace = endpoint.slice(0, separator)
        const method = endpoint.slice(separator + 1)
        const parameters = definition.parameters.map(p => ({ ...p, wire: p.wire ?? p.name }))
        const descriptor = { ...definition, id: `${spec.package}#${endpoint}`, namespace, method, parameters }
        if (definition.invocation.kind === 'direct') {
          descriptor.input = (options) => {
            const strict = options?.strict === true
            const shape = Object.fromEntries(parameters.map((p) => {
              const codec = strict ? p.strictCodec : p.codec
              const value = typeof codec.create === 'function' ? codec.create() : zod.any()
              const optional = p.source === 'json' && p.acceptsUndefined === true
              return [p.wire, optional ? value.optional() : value.nonoptional()]
            }))
            return { create: () => zod.strictObject(shape) }
          }
          descriptor.invoke = (remote, input, signal) => {
            const values = parameters.map(p => input[p.wire])
            if (definition.cancellation !== undefined) values.push(signal)
            const receiver = Reflect.get(remote, namespace)
            return Reflect.get(receiver, method).apply(receiver, values)
          }
          methods[endpoint] = descriptor
        }
        descriptors.push(descriptor)
      }
      return { package: spec.package, descriptors, methods }
    }

    const requestSchema = () => z.object({
      sessionId: z.string(), physical: z.boolean().optional(),
    }).readonly()
    const requestCodec = {
      mode: 'strict', typeSymbol: 'DeleteSessionRequest', create: requestSchema,
      jsonSchema: {
        type: 'object',
        properties: { sessionId: { type: 'string' }, physical: { type: 'boolean' } },
        required: ['sessionId'], additionalProperties: false,
      },
    }
    const resultSchema = () => z.object({
      ok: z.boolean(), sessionId: z.string(), removed: z.array(z.string()),
      deleted: z.array(z.string()).optional(), error: z.string().optional(),
    })
    const resultCodec = {
      mode: 'strict', typeSymbol: 'DeleteSessionResult', create: resultSchema,
      jsonSchema: {
        type: 'object',
        properties: {
          ok: { type: 'boolean' }, sessionId: { type: 'string' },
          removed: { type: 'array', items: { type: 'string' } },
          deleted: { type: 'array', items: { type: 'string' } },
          error: { type: 'string' },
        },
        required: ['ok', 'sessionId', 'removed'], additionalProperties: false,
      },
    }

    const binding = createTypertRemoteInfo({
      package: '@local/session-delete',
      methods: {
        'sessionDelete/delete': {
          service: 'sessionDelete',
          description: 'Remove one session from every workspace list; optionally also delete its on-disk data.',
          invocation: { kind: 'direct' },
          parameters: [{
            name: 'request', wire: 'request', source: 'json',
            codec: requestCodec, strictCodec: requestCodec,
          }],
          result: resultCodec,
          sourceLocation: { file: 'client.js', line: 1, column: 1 },
        },
      },
    }, z)

    // Dictionaries registered with the host locale service. Keys follow the
    // shared common vocabulary for generic words and this namespace for the
    // action copy. Other built-in languages fall back to English.
    const DICTS = {
      en: {
        'menu.delete': 'Remove session',
        'close': 'Close',
        'cancel': 'Cancel',
        'confirm.title': 'Remove session',
        'confirm.desc': 'Remove session “{title}” from the workspace list?',
        'confirm.sessionId': 'Session ID',
        'confirm.physical': 'Also delete from disk (physical deletion)',
        'confirm.physicalHint': 'Unchecked: only removes the session from workspace lists; its data stays on disk. Checked: permanently deletes this session ID\'s on-disk content (cannot be undone).',
        'confirm.action': 'Remove',
        'confirm.actionPhysical': 'Delete from disk',
        'confirm.pending': 'Working…',
        'confirm.error': 'Remove failed',
      },
      zh: {
        'menu.delete': '删除会话',
        'close': '关闭',
        'cancel': '取消',
        'confirm.title': '删除会话',
        'confirm.desc': '将会话“{title}”从工作区列表中移除？',
        'confirm.sessionId': '会话 ID',
        'confirm.physical': '同时从磁盘物理删除',
        'confirm.physicalHint': '默认不勾选：仅从工作区列表移除，数据保留在磁盘。勾选后：永久删除该会话 ID 在磁盘上的内容，不可恢复。',
        'confirm.action': '移除',
        'confirm.actionPhysical': '物理删除',
        'confirm.pending': '处理中…',
        'confirm.error': '操作失败',
      },
      ja: {
        'menu.delete': 'セッションを削除',
        'close': '閉じる',
        'cancel': 'キャンセル',
        'confirm.title': 'セッションを削除',
        'confirm.desc': 'セッション「{title}」をワークスペース一覧から削除しますか？',
        'confirm.sessionId': 'セッション ID',
        'confirm.physical': 'ディスクからも完全に削除（物理削除）',
        'confirm.physicalHint': 'オフ：ワークスペース一覧からのみ削除し、データは保持されます。オン：このセッション ID のディスク上の内容を完全に削除します（元に戻せません）。',
        'confirm.action': '削除',
        'confirm.actionPhysical': 'ディスクから削除',
        'confirm.pending': '処理中…',
        'confirm.error': '削除に失敗しました',
      },
      es: {
        'menu.delete': 'Eliminar sesión',
        'close': 'Cerrar',
        'cancel': 'Cancelar',
        'confirm.title': 'Eliminar sesión',
        'confirm.desc': '¿Eliminar la sesión «{title}» de la lista de espacios de trabajo?',
        'confirm.sessionId': 'ID de sesión',
        'confirm.physical': 'Eliminar también del disco (borrado físico)',
        'confirm.physicalHint': 'Desmarcado: solo se quita de las listas y los datos permanecen en disco. Marcado: elimina permanentemente el contenido en disco de este ID de sesión (no se puede deshacer).',
        'confirm.action': 'Eliminar',
        'confirm.actionPhysical': 'Eliminar del disco',
        'confirm.pending': 'Procesando…',
        'confirm.error': 'Error al eliminar',
      },
      fr: {
        'menu.delete': 'Supprimer la session',
        'close': 'Fermer',
        'cancel': 'Annuler',
        'confirm.title': 'Supprimer la session',
        'confirm.desc': 'Supprimer la session « {title} » de la liste des espaces de travail ?',
        'confirm.sessionId': 'ID de session',
        'confirm.physical': 'Supprimer aussi du disque (suppression physique)',
        'confirm.physicalHint': 'Décoché : retire seulement la session des listes, les données restent sur le disque. Coché : supprime définitivement le contenu sur disque de cet ID de session (irréversible).',
        'confirm.action': 'Supprimer',
        'confirm.actionPhysical': 'Supprimer du disque',
        'confirm.pending': 'Traitement…',
        'confirm.error': 'Échec de la suppression',
      },
      de: {
        'menu.delete': 'Sitzung löschen',
        'close': 'Schließen',
        'cancel': 'Abbrechen',
        'confirm.title': 'Sitzung löschen',
        'confirm.desc': 'Sitzung „{title}“ aus der Arbeitsbereichsliste entfernen?',
        'confirm.sessionId': 'Sitzungs-ID',
        'confirm.physical': 'Auch von der Festplatte löschen (physische Löschung)',
        'confirm.physicalHint': 'Ohne Auswahl: nur aus Listen entfernen, die Daten bleiben auf der Festplatte. Mit Auswahl: Festplattendaten dieser Sitzungs-ID werden dauerhaft gelöscht (nicht umkehrbar).',
        'confirm.action': 'Entfernen',
        'confirm.actionPhysical': 'Von Festplatte löschen',
        'confirm.pending': 'Wird verarbeitet…',
        'confirm.error': 'Entfernen fehlgeschlagen',
      },
      ru: {
        'menu.delete': 'Удалить сеанс',
        'close': 'Закрыть',
        'cancel': 'Отмена',
        'confirm.title': 'Удалить сеанс',
        'confirm.desc': 'Удалить сеанс «{title}» из списка рабочих областей?',
        'confirm.sessionId': 'ID сеанса',
        'confirm.physical': 'Также удалить с диска (физическое удаление)',
        'confirm.physicalHint': 'Без отметки: сеанс лишь убирается из списков, данные остаются на диске. С отметкой: содержимое этого ID сеанса на диске удаляется безвозвратно.',
        'confirm.action': 'Удалить',
        'confirm.actionPhysical': 'Удалить с диска',
        'confirm.pending': 'Обработка…',
        'confirm.error': 'Не удалось удалить',
      },
      pt: {
        'menu.delete': 'Remover sessão',
        'close': 'Fechar',
        'cancel': 'Cancelar',
        'confirm.title': 'Remover sessão',
        'confirm.desc': 'Remover a sessão “{title}” da lista de áreas de trabalho?',
        'confirm.sessionId': 'ID da sessão',
        'confirm.physical': 'Remover também do disco (exclusão física)',
        'confirm.physicalHint': 'Desmarcado: apenas sai das listas e os dados permanecem no disco. Marcado: exclui permanentemente o conteúdo em disco deste ID de sessão (irreversível).',
        'confirm.action': 'Remover',
        'confirm.actionPhysical': 'Remover do disco',
        'confirm.pending': 'Processando…',
        'confirm.error': 'Falha ao remover',
      },
    }

    // Mirrors the built-in destructive Menu row (.item + .danger in
    // dsh-client-ui-primitives Menu.module.css), scoped under our own prefix.
    const ROW_CSS = `
.dsh-session-delete-item {
  display: flex;
  align-items: center;
  gap: 6px;
  width: 100%;
  min-height: var(--dsh-menu-row-height, 34px);
  padding: 6px 8px;
  border: none;
  border-radius: var(--dsw-radius-md, 8px);
  background: transparent;
  cursor: pointer;
  font-size: 13px;
  line-height: 20px;
  font-family: inherit;
  color: var(--dsw-alias-state-error-primary);
  text-align: left;
}
.dsh-session-delete-item-icon {
  display: inline-flex;
  flex: none;
  align-items: center;
  justify-content: center;
  width: 14px;
  height: 14px;
  color: var(--dsw-alias-state-error-primary);
}
.dsh-session-delete-item-icon svg {
  width: 14px;
  height: 14px;
}
.dsh-session-delete-item-label {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.dsh-session-delete-separator {
  flex: none;
  align-self: stretch;
  height: 0.5px;
  margin: 3px 8px;
  background: var(--dsw-alias-border-l2, rgba(127,127,127,0.35));
}
@media (hover: hover) {
  .dsh-session-delete-item:hover:not(:disabled) {
    background: var(--dsw-alias-interactive-bg-hover-danger, var(--dsw-alias-interactive-bg-hover, rgba(127,127,127,0.12)));
  }
}
.dsh-session-delete-item:focus-visible:not(:disabled) {
  background: var(--dsw-alias-interactive-bg-hover-danger, var(--dsw-alias-interactive-bg-hover, rgba(127,127,127,0.12)));
  outline: none;
}
`

    const state = { pending: null, busy: false, error: null, namespace: null, notify: null }

    function confirmDelete(t) {
      const req = state.pending
      const ns = state.namespace
      if (!req || state.busy || !ns) return
      state.busy = true
      state.error = null
      state.notify && state.notify()
      const payload = req.physical === true
        ? { sessionId: req.sessionId, physical: true }
        : { sessionId: req.sessionId }
      Promise.resolve(ns.delete(payload))
        .then((result) => {
          state.busy = false
          if (result && result.ok === false) {
            state.error = result.error || t('confirm.error')
          } else {
            state.pending = null
          }
          state.notify && state.notify()
        })
        .catch((reason) => {
          state.busy = false
          state.error = reason instanceof Error ? reason.message : String(reason)
          state.notify && state.notify()
        })
    }

    // Built-in `IconTrashOutlineRegular` (dsh-client-ui-primitives trash-outline), 16px box,
    // 1px regular stroke, drawn in currentColor so the row's error tone carries over.
    function trashIcon() {
      const stroke = { vectorEffect: 'non-scaling-stroke', stroke: 'currentColor' }
      return h('svg', {
        xmlns: 'http://www.w3.org/2000/svg', viewBox: '0 0 16 16', width: 14, height: 14,
        fill: 'none', strokeWidth: 1, 'aria-hidden': true,
        style: {
          width: 14, height: 14, display: 'block', flex: 'none',
          color: 'var(--dsw-alias-state-error-primary)',
        },
      },
        h('path', { ...stroke, d: 'M1.28149 3.88831H14.7187' }),
        h('path', { ...stroke, d: 'M5.41602 3.88833V2.47962C5.41602 2.29282 5.52492 2.11366 5.71876 1.98157C5.9126 1.84948 6.17551 1.77527 6.44964 1.77527H9.55053C9.82466 1.77527 10.0876 1.84948 10.2814 1.98157C10.4753 2.11366 10.5842 2.29282 10.5842 2.47962V3.88833' }),
        h('path', { ...stroke, d: 'M2.57349 3.88831L3.19366 13.2943C3.21937 13.5502 3.33952 13.7872 3.53065 13.9593C3.72178 14.1313 3.97016 14.2259 4.22729 14.2246H11.7728C12.0299 14.2259 12.2783 14.1313 12.4694 13.9593C12.6605 13.7872 12.7807 13.5502 12.8064 13.2943L13.4266 3.88831' }),
        h('path', { ...stroke, d: 'M6.44946 6.98926V11.1238' }),
        h('path', { ...stroke, d: 'M9.55054 6.98926V11.1238' }),
      )
    }

    // `t` is supplied by the slot renderer (registration declares `locale: NS`)
    // and is re-derived on every active-locale change, so the row re-renders
    // in the new language without our own subscription.
    function DeleteMenuItem({ sessionId, displayTitle, useMenuOpenState, t }) {
      const [, setOpen] = useMenuOpenState()
      const onClick = () => {
        setOpen(false)
        state.pending = { sessionId, displayTitle: displayTitle || '', physical: false }
        state.error = null
        state.notify && state.notify()
      }
      return h(React.Fragment, null,
        h('style', { key: 'style', dangerouslySetInnerHTML: { __html: ROW_CSS } }),
        h('div', {
          key: 'separator', role: 'separator', className: 'dsh-session-delete-separator',
          style: {
            flex: 'none', alignSelf: 'stretch', height: '0.5px', margin: '3px 8px',
            background: 'var(--dsw-alias-border-l2, rgba(127,127,127,0.35))',
          },
        }),
        h('button', {
          key: 'button', type: 'button', role: 'menuitem', className: 'dsh-session-delete-item', onClick,
        },
          h('span', {
            className: 'dsh-session-delete-item-icon',
            style: {
              display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
              flex: 'none', width: 14, height: 14, lineHeight: 0,
              color: 'var(--dsw-alias-state-error-primary)',
            },
          }, trashIcon()),
          h('span', { className: 'dsh-session-delete-item-label' }, t('menu.delete')),
        ),
      )
    }

    function DeleteConfirmDialog({ t }) {
      const [, force] = React.useReducer(n => n + 1, 0)
      React.useEffect(() => {
        state.notify = force
        return () => { state.notify = null }
      }, [])
      const req = state.pending
      if (!req) return null
      const close = () => { if (!state.busy) { state.pending = null; state.error = null; force() } }
      const btn = (label, onClick, danger) => h('button', {
        type: 'button', disabled: state.busy, onClick,
        style: {
          padding: '6px 14px', borderRadius: 6, cursor: state.busy ? 'default' : 'pointer',
          border: danger ? '1px solid var(--dsw-alias-state-error-primary, #e5484d)' : '1px solid var(--dsw-alias-border-l2, #888)',
          background: danger ? 'var(--dsw-alias-state-error-primary, #e5484d)' : 'transparent',
          color: danger ? 'var(--dsw-alias-bg-base, #fff)' : 'var(--dsw-alias-label-primary, inherit)',
          fontSize: 13,
        },
      }, label)
      return h('div', {
        style: {
          position: 'fixed', inset: 0, zIndex: 10000, display: 'flex',
          alignItems: 'center', justifyContent: 'center',
          background: 'rgba(0,0,0,0.45)',
        },
        onMouseDown: (e) => { if (e.target === e.currentTarget) close() },
      }, h('div', {
        role: 'dialog', 'aria-modal': 'true', 'aria-label': t('confirm.title'),
        style: {
          width: 380, maxWidth: '90vw', padding: 20, borderRadius: 12,
          background: 'var(--dsw-alias-bg-overlay, var(--dsw-alias-bg-layer-1, #fff))',
          color: 'var(--dsw-alias-label-primary, inherit)',
          border: '1px solid var(--dsw-alias-border-l1, #ccc)',
          boxShadow: '0 12px 40px rgba(0,0,0,0.3)',
        },
      },
        h('div', { style: { fontSize: 15, fontWeight: 600, marginBottom: 10 } }, t('confirm.title')),
        h('div', { style: { fontSize: 13, lineHeight: 1.5, color: 'var(--dsw-alias-label-secondary, #888)' } }, t('confirm.desc', { title: req.displayTitle })),
        h('div', {
          style: {
            marginTop: 10, padding: '8px 10px', borderRadius: 8,
            background: 'var(--dsw-alias-bg-layer-2, rgba(127,127,127,0.08))',
            border: '1px solid var(--dsw-alias-border-l1, rgba(127,127,127,0.25))',
          },
        },
          h('div', { style: { fontSize: 11, lineHeight: '16px', marginBottom: 2, color: 'var(--dsw-alias-label-secondary, #888)' } }, t('confirm.sessionId')),
          h('div', {
            style: {
              fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Consolas, "Liberation Mono", monospace',
              fontSize: 12, lineHeight: '18px', wordBreak: 'break-all',
              color: 'var(--dsw-alias-label-primary, inherit)',
              userSelect: 'text', cursor: 'text',
            },
          }, String(req.sessionId || '')),
        ),
        h('label', {
          style: {
            display: 'flex', alignItems: 'flex-start', gap: 8, marginTop: 14,
            fontSize: 13, lineHeight: 1.45, color: 'var(--dsw-alias-label-primary, inherit)',
            cursor: state.busy ? 'default' : 'pointer',
          },
        },
          h('input', {
            type: 'checkbox', checked: req.physical === true, disabled: state.busy,
            'aria-label': t('confirm.physical'),
            onChange: (e) => {
              if (state.busy || !state.pending) return
              state.pending = { ...state.pending, physical: e.target.checked === true }
              state.notify && state.notify()
            },
            style: {
              margin: '2px 0 0 0', flex: 'none', width: 14, height: 14,
              accentColor: 'var(--dsw-alias-state-error-primary, #e5484d)',
              cursor: state.busy ? 'default' : 'pointer',
            },
          }),
          h('span', { style: { flex: 1, minWidth: 0 } },
            h('span', { style: { display: 'block' } }, t('confirm.physical')),
            h('span', {
              style: {
                display: 'block', marginTop: 2, fontSize: 12, lineHeight: 1.5,
                color: req.physical === true
                  ? 'var(--dsw-alias-state-error-primary, #e5484d)'
                  : 'var(--dsw-alias-label-secondary, #888)',
              },
            }, t('confirm.physicalHint')),
          ),
        ),
        state.error ? h('div', { role: 'alert', style: { marginTop: 10, fontSize: 12, color: 'var(--dsw-alias-state-error-primary, #e5484d)' } }, state.error) : null,
        h('div', { style: { display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 20 } },
          btn(t('cancel'), close, false),
          btn(state.busy
            ? t('confirm.pending')
            : (req.physical === true ? t('confirm.actionPhysical') : t('confirm.action')), () => confirmDelete(t), true),
        ),
      ))
    }

    return {
      inject: ['slots', 'locale', 'remote'],
      async apply(ctx) {
        const unmount = await ctx.remote.$mount(binding)
        // The generated namespace is registered by `$mount` as its own service.
        // Read it by key; `ctx.remote.sessionDelete` fails the property-inject guard.
        state.namespace = ctx.get('remote.sessionDelete') || null

        // Register dictionaries; the disposer is owned by this plugin's effect.
        ctx.effect(() => ctx.locale.register(NS, DICTS), 'session-delete: dictionaries')

        ctx.effect(() => {
          const offMenu = ctx.slots.inject('sidebar.workspaces.session.menu.item', () => ctx.slots.register(
            {
              name: 'sidebar.workspaces.session.menu.item', id: 'session-delete', order: 650,
              locale: NS, label: () => ctx.locale.bind(NS)('menu.delete'),
            },
            DeleteMenuItem,
          ))
          const offDialog = ctx.slots.inject('shell.overlay', () => ctx.slots.register(
            { name: 'shell.overlay', id: 'session-delete-confirm', locale: NS },
            DeleteConfirmDialog,
          ))
          return () => { offMenu && offMenu(); offDialog && offDialog() }
        }, 'session-delete: menu + dialog')

        return async () => { await unmount() }
      },
    }
  },
})
