//
//  TranslatedName.swift
//  Gym 2.0
//
//  Created by Colin Rüegg on 18.12.2026.
//

/// The equipment, muscle groups and muscles, whose name is in the data language of the user
protocol TranslatedName {
    var name: String { get }
    var englishName: String? { get }
}

extension TranslatedName {
    /// The name to compare with in code, the same in every language. Rows stored before translations only have their
    /// name, which is English.
    var codeName: String {
        englishName ?? name
    }
}

extension Equipment: TranslatedName {}
extension MuscleGroup: TranslatedName {}
extension Muscle: TranslatedName {}
extension EquipmentDTO: TranslatedName {}
extension MuscleGroupDTO: TranslatedName {}
extension MuscleDTO: TranslatedName {}
