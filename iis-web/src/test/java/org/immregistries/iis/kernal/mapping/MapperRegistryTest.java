package org.immregistries.iis.kernal.mapping;

import org.immregistries.iis.kernal.mapping.mappers.resources.IisResourceMasterReportedMapper;
import org.immregistries.iis.kernal.mapping.mappers.resources.IisResourceMapper;
import org.immregistries.iis.kernal.model.*;
import org.junit.jupiter.api.Test;

import java.util.List;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;
import static org.springframework.test.util.ReflectionTestUtils.setField;

/**
 * Which master/reported mapper the registry picks for a local object: the one declaring its
 * exact class, else the one declaring its closest parent.
 */
@SuppressWarnings({"rawtypes", "unchecked"})
class MapperRegistryTest {

	private final IisResourceMasterReportedMapper patientMapper =
		mapperOf(PatientMaster.class, PatientReported.class);
	private final IisResourceMasterReportedMapper observationMapper =
		mapperOf(ObservationMaster.class, ObservationReported.class);
	private final MapperRegistry registry = new MapperRegistry();

	MapperRegistryTest() {
		setField(registry, "mapperMastersReported", List.of(observationMapper, patientMapper));
		setField(registry, "resourceMappers", List.<IisResourceMapper>of());
	}

	private static IisResourceMasterReportedMapper mapperOf(Class master, Class reported) {
		IisResourceMasterReportedMapper mapper = mock(IisResourceMasterReportedMapper.class);
		when(mapper.localMasterType()).thenReturn(master);
		when(mapper.localReportedType()).thenReturn(reported);
		return mapper;
	}

	@Test
	void theExactTypesFindTheirMapper() {
		assertSame(patientMapper, registry.resourceMapper(new PatientReported()));
		assertSame(patientMapper, registry.resourceMapper(new PatientMaster()));
		assertSame(observationMapper, registry.resourceMapper(new ObservationMaster()));
	}

	@Test
	void anExactMatchWinsOverAParentMatch() {
		// ObservationReported extends ObservationMaster: both are declared by the same mapper
		assertSame(observationMapper, registry.resourceMapper(new ObservationReported()));
	}

	@Test
	void studentsUseTheMapperOfThePatientClassTheyExtend() {
		assertSame(patientMapper, registry.resourceMapper(new StudentReported()));
		assertSame(patientMapper, registry.resourceMapper(new StudentMaster()));
	}

	@Test
	void aTypeNoMapperDeclaresIsStillRejected() {
		assertThrows(RuntimeException.class, () -> registry.resourceMapper(new VaccinationReported()));
	}
}
