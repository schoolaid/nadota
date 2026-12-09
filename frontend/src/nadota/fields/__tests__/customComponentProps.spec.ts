import { describe, expect, it } from 'vitest'
import { customComponentProps } from '../customComponentProps'

describe('customComponentProps', () => {
  it('deja fuera lo del motor y aplana las componentProps del backend', () => {
    // Lo que manda el CustomComponent del contrato (->withData()) en la ficha
    const props = customComponentProps({
      componentPath: '/src/modules/contracts/components/ContractDetail.vue',
      isCustomField: true,
      position: 'inside',
      componentProps: { color: 'green' },
      data: { id: 1 },
      componentData: { id: 1 },
      width: '1/2',
    })

    expect(props).toEqual({ width: '1/2', color: 'green' })
  })

  it('las componentProps ganan sobre las props del field', () => {
    expect(customComponentProps({ width: '1/2', componentProps: { width: 'full' } })).toEqual({ width: 'full' })
  })

  it('tolera componentProps vacío (array PHP) y un field sin props', () => {
    expect(customComponentProps({ componentPath: '/x', componentProps: [] })).toEqual({})
    expect(customComponentProps(undefined)).toEqual({})
  })
})
