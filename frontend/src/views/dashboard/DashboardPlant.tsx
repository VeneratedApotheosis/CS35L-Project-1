"use client"

import type { DashboardHabit } from "@/lib/dashboard"
import { habitSeed } from "@/pottedPlant/habitSeed"
import { plantTypeById } from "@/pottedPlant/plants/plantTypes"
import { wiltForHealth } from "@/pottedPlant/plants/staged/wilt"

/**
 * The habit's own plant, small: the same type, seed, stage and wilt as on the Garden, in a box of fixed
 * size so a list never jumps while plants draw. Decorative: the row says the health in text.
 */
export function DashboardPlant({ habit, tall = false }: {
  habit: Pick<DashboardHabit, "id" | "stage" | "health"> & { plant_type?: string }
  /** Show the whole height, for a plant that stands up. By default the box is cut for a drooping one. */
  tall?: boolean
}) {
  const plant = habit.plant_type ? plantTypeById(habit.plant_type) : undefined
  return (
    <div className={`dashboard-plant${tall ? " dashboard-plant--tall" : ""}`} data-health={habit.health} aria-hidden="true">
      {plant && <plant.Preview seed={habitSeed(habit.id)} stage={habit.stage ?? 1} wilt={wiltForHealth(habit.health)} />}
    </div>
  )
}
