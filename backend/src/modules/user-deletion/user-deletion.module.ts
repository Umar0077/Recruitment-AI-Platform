import { FirebaseAdminService } from "../../integrations/firebase/firebase-admin.service";
import { Controller, Get, Module, Param, ParseUUIDPipe, Post } from '@nestjs/common';
import { UserDeletionService } from './user-deletion.service';
import { Ctx, type RequestContext } from '../../common/http';
import { RequirePermissions } from '../../common/decorators';
import { PERMISSIONS as P } from '../../common/constants/permissions';
import { RecordingStorage } from '../../integrations/storage/recording-storage';
@Controller('user-deletions')
class UserDeletionController {
 constructor(private readonly service: UserDeletionService) {}
 @Get() @RequirePermissions(P.CANDIDATES_READ) list(@Ctx() {user}:RequestContext) { return this.service.list(user); }
 @Get(':id') @RequirePermissions(P.CANDIDATES_READ) status(@Param('id',ParseUUIDPipe) id:string,@Ctx() {user}:RequestContext) { return this.service.status(id,user); }
 @Post(':id/retry') @RequirePermissions(P.CANDIDATES_READ) retry(@Param('id',ParseUUIDPipe) id:string,@Ctx() {user}:RequestContext) { return this.service.retry(id,user); }
}
@Module({controllers:[UserDeletionController],providers:[UserDeletionService,RecordingStorage,FirebaseAdminService],exports:[UserDeletionService]})
export class UserDeletionModule {}
