import { describe, expect, it } from 'vitest'
import { SignalSourceManager } from '@/plotComponent/application/interfaces/signalSource'
import { ViewPort } from '@/plotComponent/application/types/viewPort'
import { UnknownSignalLabelError } from '@/plotComponent/domain/dataManager/dataManager'
import { DataManagerNaive } from '@/plotComponent/domain/dataManager/dataManagerNaive'

describe('DataManagerNaive', () => {
    it('rejects unknown labels instead of reading undefined', async () => {
        const dataManager = new DataManagerNaive(new SignalSourceManager())

        await expect(
            dataManager.fetchData(['missing'], new ViewPort(0, 10), 100),
        ).rejects.toBeInstanceOf(UnknownSignalLabelError)
    })
})
